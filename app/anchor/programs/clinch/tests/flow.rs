//! Integration tests against the compiled program (target/deploy/clinch.so),
//! run in LiteSVM. Build first: `anchor build` (or `cargo build-sbf`), then
//! `cargo test -p clinch --test flow`.

use anchor_lang::{
    prelude::Pubkey,
    solana_program::{clock::Clock, instruction::Instruction},
    AccountDeserialize, InstructionData, ToAccountMetas,
};
use anchor_spl::{associated_token::get_associated_token_address, token::TokenAccount};
use clinch::{constants::*, state::*};
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_message::{Message, VersionedMessage};
use solana_signer::Signer;
use solana_transaction::versioned::VersionedTransaction;

const USD: u64 = 1_000_000;
const NOW: i64 = 1_780_000_000;
const DAY: i64 = 86_400;

fn so_path() -> std::path::PathBuf {
    std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../target/deploy/clinch.so")
}

fn sha256(b: &[u8]) -> [u8; 32] {
    clinch::hash::sha256(b)
}

struct Env {
    svm: LiteSVM,
    admin: Keypair,
    pa: Keypair,
    config: Pubkey,
    usdc_mint: Pubkey,
    mint_authority: Pubkey,
}

fn pda(seeds: &[&[u8]]) -> Pubkey {
    Pubkey::find_program_address(seeds, &clinch::ID).0
}

fn set_time(svm: &mut LiteSVM, t: i64) {
    let mut c: Clock = svm.get_sysvar();
    c.unix_timestamp = t;
    svm.set_sysvar(&c);
}

/// Sends one transaction; returns the program error code on failure.
fn send(svm: &mut LiteSVM, ixs: &[Instruction], payer: &Keypair, signers: &[&Keypair]) -> Result<(), Option<u32>> {
    svm.expire_blockhash();
    let msg = Message::new_with_blockhash(ixs, Some(&payer.pubkey()), &svm.latest_blockhash());
    let mut all: Vec<&Keypair> = vec![payer];
    for s in signers {
        if s.pubkey() != payer.pubkey() {
            all.push(s);
        }
    }
    let tx = VersionedTransaction::try_new(VersionedMessage::Legacy(msg), &all).expect("sign");
    svm.send_transaction(tx).map(|_| ()).map_err(|e| {
        let s = format!("{:?}", e.err);
        let code = s
            .split("Custom(")
            .nth(1)
            .and_then(|r| r.split(')').next())
            .and_then(|n| n.parse::<u32>().ok());
        if code.is_none() {
            eprintln!("tx failed: {s}\nlogs: {:#?}", e.meta.logs);
        }
        code
    })
}

fn code(e: clinch::error::ClinchError) -> Result<(), Option<u32>> {
    Err(Some(6000 + e as u32))
}

fn token_amount(svm: &LiteSVM, addr: &Pubkey) -> u64 {
    match svm.get_account(addr) {
        Some(a) if !a.data.is_empty() => TokenAccount::try_deserialize(&mut a.data.as_slice()).unwrap().amount,
        _ => 0,
    }
}

fn goal_state(svm: &LiteSVM, goal: &Pubkey) -> Goal {
    let a = svm.get_account(goal).expect("goal exists");
    Goal::try_deserialize(&mut a.data.as_slice()).unwrap()
}

fn setup() -> Env {
    let mut svm = LiteSVM::new();
    svm.add_program_from_file(clinch::ID, so_path())
        .expect("target/deploy/clinch.so missing: run `anchor build` first");
    set_time(&mut svm, NOW);
    let admin = Keypair::new();
    let pa = Keypair::new();
    svm.airdrop(&admin.pubkey(), 10_000_000_000).unwrap();
    svm.airdrop(&pa.pubkey(), 50_000_000_000).unwrap();

    let config = pda(&[CONFIG_SEED]);
    let usdc_mint = pda(&[USDC_MINT_SEED]);
    let mint_authority = pda(&[MINT_AUTHORITY_SEED]);
    let ix = Instruction {
        program_id: clinch::ID,
        accounts: clinch::accounts::InitConfig {
            admin: admin.pubkey(),
            config,
            usdc_mint,
            mint_authority,
            token_program: anchor_spl::token::ID,
            system_program: anchor_lang::system_program::ID,
        }
        .to_account_metas(None),
        data: clinch::instruction::InitConfig { price_authority: pa.pubkey(), faucet_amount: 10_000 * USD, faucet_cooldown: 3600 }.data(),
    };
    send(&mut svm, &[ix], &admin, &[]).expect("init_config");
    Env { svm, admin, pa, config, usdc_mint, mint_authority }
}

impl Env {
    fn user(&mut self) -> Keypair {
        let u = Keypair::new();
        self.svm.airdrop(&u.pubkey(), 1_000_000_000).unwrap();
        u
    }

    fn faucet_ix(&self, user: &Pubkey) -> Instruction {
        Instruction {
            program_id: clinch::ID,
            accounts: clinch::accounts::Faucet {
                user: *user,
                payer: self.pa.pubkey(),
                config: self.config,
                usdc_mint: self.usdc_mint,
                mint_authority: self.mint_authority,
                user_usdc: get_associated_token_address(user, &self.usdc_mint),
                faucet_record: pda(&[FAUCET_SEED, user.as_ref()]),
                token_program: anchor_spl::token::ID,
                associated_token_program: anchor_spl::associated_token::ID,
                system_program: anchor_lang::system_program::ID,
            }
            .to_account_metas(None),
            data: clinch::instruction::Faucet {}.data(),
        }
    }

    fn faucet(&mut self, user: &Keypair) {
        let ix = self.faucet_ix(&user.pubkey());
        let pa = self.pa.insecure_clone();
        send(&mut self.svm, &[ix], &pa, &[user]).expect("faucet");
    }

    /// Registers a mirror mint; returns (mirror, mint).
    fn mirror(&mut self, id: &str, decimals: u8) -> (Pubkey, Pubkey) {
        let h = sha256(id.as_bytes());
        let mirror = pda(&[MIRROR_SEED, &h]);
        let mint = pda(&[MIRROR_MINT_SEED, &h]);
        let ix = Instruction {
            program_id: clinch::ID,
            accounts: clinch::accounts::RegisterMirror {
                price_authority: self.pa.pubkey(),
                config: self.config,
                mirror,
                mirror_mint: mint,
                mint_authority: self.mint_authority,
                token_program: anchor_spl::token::ID,
                system_program: anchor_lang::system_program::ID,
            }
            .to_account_metas(None),
            data: clinch::instruction::RegisterMirror { coingecko_id: id.to_string(), id_hash: h, decimals }.data(),
        };
        let pa = self.pa.insecure_clone();
        send(&mut self.svm, &[ix], &pa, &[]).expect("register_mirror");
        (mirror, mint)
    }

    fn goal_pdas(owner: &Pubkey, goal_id: u64) -> (Pubkey, Pubkey) {
        let goal = pda(&[GOAL_SEED, owner.as_ref(), &goal_id.to_le_bytes()]);
        let safe = pda(&[SAFE_SEED, goal.as_ref()]);
        (goal, safe)
    }

    fn create_goal(&mut self, owner: &Keypair, goal_id: u64, target: u64, deadline: i64, auto: bool, deposit: u64) -> (Pubkey, Pubkey) {
        let (goal, safe) = Self::goal_pdas(&owner.pubkey(), goal_id);
        let create = Instruction {
            program_id: clinch::ID,
            accounts: clinch::accounts::CreateGoal {
                owner: owner.pubkey(),
                payer: self.pa.pubkey(),
                config: self.config,
                goal,
                usdc_mint: self.usdc_mint,
                safe,
                token_program: anchor_spl::token::ID,
                system_program: anchor_lang::system_program::ID,
            }
            .to_account_metas(None),
            data: clinch::instruction::CreateGoal { goal_id, name: "Zanzibar".into(), target, deadline, auto_clinch: auto }.data(),
        };
        let dep = self.deposit_ix(&owner.pubkey(), goal, safe, deposit);
        let pa = self.pa.insecure_clone();
        send(&mut self.svm, &[create, dep], &pa, &[owner]).expect("create_goal + deposit");
        (goal, safe)
    }

    fn deposit_ix(&self, owner: &Pubkey, goal: Pubkey, safe: Pubkey, amount: u64) -> Instruction {
        Instruction {
            program_id: clinch::ID,
            accounts: clinch::accounts::Deposit {
                owner: *owner,
                config: self.config,
                goal,
                usdc_mint: self.usdc_mint,
                owner_usdc: get_associated_token_address(owner, &self.usdc_mint),
                safe,
                token_program: anchor_spl::token::ID,
            }
            .to_account_metas(None),
            data: clinch::instruction::Deposit { amount }.data(),
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn rebalance_ix(&self, owner: &Pubkey, signer_pa: &Pubkey, goal: Pubkey, safe: Pubkey, m: (Pubkey, Pubkey), side: Side, amount: u64, price: u64, ts: i64) -> Instruction {
        let grow = pda(&[GROW_SEED, goal.as_ref(), m.1.as_ref()]);
        Instruction {
            program_id: clinch::ID,
            accounts: clinch::accounts::Rebalance {
                owner: *owner,
                price_authority: *signer_pa,
                payer: self.pa.pubkey(),
                config: self.config,
                goal,
                usdc_mint: self.usdc_mint,
                safe,
                mirror: m.0,
                mirror_mint: m.1,
                grow,
                mint_authority: self.mint_authority,
                rent_receiver: self.pa.pubkey(),
                token_program: anchor_spl::token::ID,
                system_program: anchor_lang::system_program::ID,
            }
            .to_account_metas(None),
            data: clinch::instruction::Rebalance { side, amount, price, price_ts: ts }.data(),
        }
    }

    fn rebalance(&mut self, owner: &Keypair, goal: Pubkey, safe: Pubkey, m: (Pubkey, Pubkey), side: Side, amount: u64, price: u64) -> Result<(), Option<u32>> {
        let ix = self.rebalance_ix(&owner.pubkey(), &self.pa.pubkey(), goal, safe, m, side, amount, price, self.now());
        let pa = self.pa.insecure_clone();
        send(&mut self.svm, &[ix], &pa, &[owner])
    }

    fn clinch_ix(&self, owner: &Pubkey, owner_signs: bool, goal: Pubkey, safe: Pubkey, picks: &[((Pubkey, Pubkey), u64)], ts: i64) -> Instruction {
        let mut accounts = clinch::accounts::Clinch {
            price_authority: self.pa.pubkey(),
            owner: *owner,
            config: self.config,
            goal,
            usdc_mint: self.usdc_mint,
            safe,
            mint_authority: self.mint_authority,
            rent_receiver: self.pa.pubkey(),
            token_program: anchor_spl::token::ID,
        }
        .to_account_metas(None);
        if owner_signs {
            accounts[1].is_signer = true;
        }
        for ((mirror, mint), _) in picks {
            accounts.push(anchor_lang::prelude::AccountMeta::new_readonly(*mirror, false));
            accounts.push(anchor_lang::prelude::AccountMeta::new(*mint, false));
            accounts.push(anchor_lang::prelude::AccountMeta::new(pda(&[GROW_SEED, goal.as_ref(), mint.as_ref()]), false));
        }
        Instruction {
            program_id: clinch::ID,
            accounts,
            data: clinch::instruction::Clinch { prices: picks.iter().map(|p| p.1).collect(), price_ts: ts }.data(),
        }
    }

    fn withdraw_ix(&self, owner: &Pubkey, goal: Pubkey, safe: Pubkey, early: bool) -> Instruction {
        Instruction {
            program_id: clinch::ID,
            accounts: clinch::accounts::Withdraw {
                owner: *owner,
                config: self.config,
                goal,
                usdc_mint: self.usdc_mint,
                safe,
                owner_usdc: get_associated_token_address(owner, &self.usdc_mint),
                token_program: anchor_spl::token::ID,
            }
            .to_account_metas(None),
            data: clinch::instruction::Withdraw { early }.data(),
        }
    }

    fn now(&self) -> i64 {
        self.svm.get_sysvar::<Clock>().unix_timestamp
    }

    fn grow(&self, goal: Pubkey, mint: Pubkey) -> Pubkey {
        pda(&[GROW_SEED, goal.as_ref(), mint.as_ref()])
    }
}

const P: u64 = PRICE_SCALE;

#[test]
fn full_flow_faucet_create_buy_rise_clinch_withdraw() {
    let mut e = setup();
    let user = e.user();
    e.faucet(&user);
    let ata = get_associated_token_address(&user.pubkey(), &e.usdc_mint);
    assert_eq!(token_amount(&e.svm, &ata), 10_000 * USD);

    let sol = e.mirror("solana", 9);
    let gold = e.mirror("pax-gold", 9);
    let (goal, safe) = e.create_goal(&user, 1, 5_000 * USD, NOW + 200 * DAY, false, 4_000 * USD);
    assert_eq!(token_amount(&e.svm, &safe), 4_000 * USD);

    // Buy $500 of SOL at $200 and $500 of gold at $4,000.
    e.rebalance(&user, goal, safe, sol, Side::Buy, 500 * USD, 200 * P).unwrap();
    e.rebalance(&user, goal, safe, gold, Side::Buy, 500 * USD, 4_000 * P).unwrap();
    assert_eq!(token_amount(&e.svm, &safe), 3_000 * USD);
    assert_eq!(token_amount(&e.svm, &e.grow(goal, sol.1)), 2_500_000_000); // 2.5 SOL
    assert_eq!(goal_state(&e.svm, &goal).picks.len(), 2);

    // Prices rise: SOL $1,000 (2.5 SOL = $2,500), gold $4,000 ($500). Total $6,000 >= $5,000.
    set_time(&mut e.svm, NOW + 10 * DAY);
    let ts = e.now();
    let ix = e.clinch_ix(&user.pubkey(), true, goal, safe, &[(sol, 1_000 * P), (gold, 4_000 * P)], ts);
    let pa = e.pa.insecure_clone();
    send(&mut e.svm, &[ix], &pa, &[&user]).expect("clinch");

    let g = goal_state(&e.svm, &goal);
    assert_eq!(g.status, GoalStatus::Clinched);
    // Exactly the target in Safe; the extra stays in Grow.
    assert_eq!(token_amount(&e.svm, &safe), 5_000 * USD);
    assert_eq!(token_amount(&e.svm, &e.grow(goal, sol.1)), 500_000_000); // 0.5 SOL left = $500
    assert_eq!(token_amount(&e.svm, &e.grow(goal, gold.1)), 125_000_000); // gold untouched

    // Withdraw with Grow still held is rejected.
    set_time(&mut e.svm, NOW + 201 * DAY);
    let ix = e.withdraw_ix(&user.pubkey(), goal, safe, false);
    assert_eq!(send(&mut e.svm, &[ix], &user, &[]), code(clinch::error::ClinchError::GrowNotEmpty));

    // Sell the rest of Grow, then withdraw everything.
    e.rebalance(&user, goal, safe, sol, Side::Sell, 500_000_000, 1_000 * P).unwrap();
    e.rebalance(&user, goal, safe, gold, Side::Sell, 125_000_000, 4_000 * P).unwrap();
    assert!(goal_state(&e.svm, &goal).picks.is_empty());
    assert!(e.svm.get_account(&e.grow(goal, sol.1)).map(|a| a.lamports == 0).unwrap_or(true), "emptied Grow account is closed");
    let ix = e.withdraw_ix(&user.pubkey(), goal, safe, false);
    send(&mut e.svm, &[ix], &user, &[]).expect("withdraw");
    assert_eq!(token_amount(&e.svm, &safe), 0);
    // 10,000 - 4,000 deposited + 6,000 back.
    assert_eq!(token_amount(&e.svm, &ata), 12_000 * USD);
    assert_eq!(goal_state(&e.svm, &goal).status, GoalStatus::Withdrawn);
}

#[test]
fn clinch_sells_only_up_to_target_extra_stays_in_grow() {
    let mut e = setup();
    let user = e.user();
    e.faucet(&user);
    let sol = e.mirror("solana", 9);
    let (goal, safe) = e.create_goal(&user, 7, 1_000 * USD, NOW + 100 * DAY, true, 900 * USD);
    e.rebalance(&user, goal, safe, sol, Side::Buy, 300 * USD, 100 * P).unwrap(); // 3 SOL; Safe $600
    // SOL to $200: Grow $600, total $1,200. Clinch must sell exactly $400 (2 SOL).
    let ts = e.now();
    let ix = e.clinch_ix(&user.pubkey(), false, goal, safe, &[(sol, 200 * P)], ts);
    let pa = e.pa.insecure_clone();
    send(&mut e.svm, &[ix], &pa, &[]).expect("auto clinch");
    assert_eq!(token_amount(&e.svm, &safe), 1_000 * USD);
    assert_eq!(token_amount(&e.svm, &e.grow(goal, sol.1)), 1_000_000_000); // 1 SOL left = $200
}

#[test]
fn auto_clinch_by_price_authority_only_when_enabled() {
    let mut e = setup();
    let user = e.user();
    e.faucet(&user);
    let sol = e.mirror("solana", 9);
    let (goal, safe) = e.create_goal(&user, 2, 1_000 * USD, NOW + 100 * DAY, false, 900 * USD);
    e.rebalance(&user, goal, safe, sol, Side::Buy, 100 * USD, 100 * P).unwrap();

    let ts = e.now();
    let pa = e.pa.insecure_clone();
    // Auto-clinch off: the price authority alone can't clinch.
    let ix = e.clinch_ix(&user.pubkey(), false, goal, safe, &[(sol, 300 * P)], ts);
    assert_eq!(send(&mut e.svm, &[ix], &pa, &[]), code(clinch::error::ClinchError::OwnerSignatureRequired));

    // Owner turns auto-clinch on; now it works without the owner.
    let on = Instruction {
        program_id: clinch::ID,
        accounts: clinch::accounts::UpdateGoal { owner: user.pubkey(), goal }.to_account_metas(None),
        data: clinch::instruction::SetAutoClinch { enabled: true }.data(),
    };
    send(&mut e.svm, &[on], &user, &[]).unwrap();
    let ix = e.clinch_ix(&user.pubkey(), false, goal, safe, &[(sol, 300 * P)], ts);
    send(&mut e.svm, &[ix], &pa, &[]).expect("auto clinch");
    assert_eq!(goal_state(&e.svm, &goal).status, GoalStatus::Clinched);
}

#[test]
fn clinch_below_target_is_rejected() {
    let mut e = setup();
    let user = e.user();
    e.faucet(&user);
    let sol = e.mirror("solana", 9);
    let (goal, safe) = e.create_goal(&user, 3, 1_000 * USD, NOW + 100 * DAY, true, 900 * USD);
    e.rebalance(&user, goal, safe, sol, Side::Buy, 100 * USD, 100 * P).unwrap();
    let ts = e.now();
    let ix = e.clinch_ix(&user.pubkey(), false, goal, safe, &[(sol, 90 * P)], ts); // price fell: $890 total
    let pa = e.pa.insecure_clone();
    assert_eq!(send(&mut e.svm, &[ix], &pa, &[]), code(clinch::error::ClinchError::BelowTarget));
    assert_eq!(goal_state(&e.svm, &goal).status, GoalStatus::Active);
}

#[test]
fn stale_price_wrong_signer_and_stranger_are_rejected() {
    let mut e = setup();
    let user = e.user();
    e.faucet(&user);
    let sol = e.mirror("solana", 9);
    let (goal, safe) = e.create_goal(&user, 4, 1_000 * USD, NOW + 100 * DAY, false, 500 * USD);

    // Stale price (older than 120 s).
    let ix = e.rebalance_ix(&user.pubkey(), &e.pa.pubkey(), goal, safe, sol, Side::Buy, 100 * USD, 100 * P, e.now() - 121);
    let pa = e.pa.insecure_clone();
    assert_eq!(send(&mut e.svm, &[ix], &pa, &[&user]), code(clinch::error::ClinchError::StalePrice));

    // Zero price.
    let ix = e.rebalance_ix(&user.pubkey(), &e.pa.pubkey(), goal, safe, sol, Side::Buy, 100 * USD, 0, e.now());
    assert_eq!(send(&mut e.svm, &[ix], &pa, &[&user]), code(clinch::error::ClinchError::ZeroPrice));

    // Wrong price signer.
    let fake = e.user();
    let ix = e.rebalance_ix(&user.pubkey(), &fake.pubkey(), goal, safe, sol, Side::Buy, 100 * USD, 100 * P, e.now());
    assert_eq!(send(&mut e.svm, &[ix], &pa, &[&user, &fake]), code(clinch::error::ClinchError::WrongPriceAuthority));

    // A stranger signing as owner: the goal PDA doesn't match their key.
    let stranger = e.user();
    let ix = e.rebalance_ix(&stranger.pubkey(), &e.pa.pubkey(), goal, safe, sol, Side::Buy, 100 * USD, 100 * P, e.now());
    assert!(send(&mut e.svm, &[ix], &pa, &[&stranger]).is_err());

    // A stranger can't withdraw someone else's goal.
    let ix = e.withdraw_ix(&stranger.pubkey(), goal, safe, true);
    assert!(send(&mut e.svm, &[ix], &stranger, &[]).is_err());
    assert_eq!(token_amount(&e.svm, &safe), 500 * USD);
}

#[test]
fn early_withdraw_needs_the_flag() {
    let mut e = setup();
    let user = e.user();
    e.faucet(&user);
    let (goal, safe) = e.create_goal(&user, 5, 1_000 * USD, NOW + 100 * DAY, false, 300 * USD);
    let ix = e.withdraw_ix(&user.pubkey(), goal, safe, false);
    assert_eq!(send(&mut e.svm, &[ix], &user, &[]), code(clinch::error::ClinchError::DeadlineNotReached));
    let ix = e.withdraw_ix(&user.pubkey(), goal, safe, true);
    send(&mut e.svm, &[ix], &user, &[]).expect("early withdraw");
    assert_eq!(goal_state(&e.svm, &goal).status, GoalStatus::Withdrawn);
}

#[test]
fn clinched_goal_keeps_target_in_safe() {
    let mut e = setup();
    let user = e.user();
    e.faucet(&user);
    let sol = e.mirror("solana", 9);
    let (goal, safe) = e.create_goal(&user, 6, 1_000 * USD, NOW + 100 * DAY, true, 1_100 * USD);
    let ts = e.now();
    let ix = e.clinch_ix(&user.pubkey(), false, goal, safe, &[], ts);
    let pa = e.pa.insecure_clone();
    send(&mut e.svm, &[ix], &pa, &[]).expect("clinch with no picks");
    // Buying more than the $100 above target is refused.
    assert_eq!(e.rebalance(&user, goal, safe, sol, Side::Buy, 150 * USD, 100 * P), code(clinch::error::ClinchError::WouldBreakClinch));
    e.rebalance(&user, goal, safe, sol, Side::Buy, 100 * USD, 100 * P).expect("extra can grow");
}

#[test]
fn faucet_cooldown() {
    let mut e = setup();
    let user = e.user();
    e.faucet(&user);
    let ix = e.faucet_ix(&user.pubkey());
    let pa = e.pa.insecure_clone();
    assert_eq!(send(&mut e.svm, &[ix.clone()], &pa, &[&user]), code(clinch::error::ClinchError::FaucetCooldown));
    set_time(&mut e.svm, NOW + 3601);
    send(&mut e.svm, &[ix], &pa, &[&user]).expect("after cooldown");
    let _ = &e.admin;
}
