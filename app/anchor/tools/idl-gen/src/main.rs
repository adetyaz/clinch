//! Usage (from app/anchor): cargo run --manifest-path tools/idl-gen/Cargo.toml
//! Writes target/idl/clinch.json.
use std::{fs, path::PathBuf};

fn main() {
    // rustup sets RUSTUP_TOOLCHAIN for child processes; anchor-lang-idl 0.1.4
    // then tries to reinstall it. Clear it so the program's rust-toolchain.toml applies.
    std::env::remove_var("RUSTUP_TOOLCHAIN");
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..");
    let program = root.join("programs/clinch");
    let idl = anchor_lang_idl::build::IdlBuilder::new()
        .program_path(program)
        .resolution(true)
        .build()
        .expect("IDL build failed");
    let out = root.join("target/idl/clinch.json");
    fs::create_dir_all(out.parent().unwrap()).unwrap();
    fs::write(&out, serde_json::to_string_pretty(&idl).unwrap() + "\n").unwrap();
    println!("wrote {}", out.display());
}
