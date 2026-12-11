/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/clinch.json`.
 */
export type Clinch = {
  "address": "7k6ePvH6AFNQbBmrtKhF9SW8K52MUjRf1Q2G5pDxVhBn",
  "metadata": {
    "name": "clinch",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Clinch: goal savings with a Safe jar and a Grow jar"
  },
  "instructions": [
    {
      "name": "clinch",
      "discriminator": [
        250,
        5,
        33,
        144,
        141,
        9,
        17,
        86
      ],
      "accounts": [
        {
          "name": "priceAuthority",
          "writable": true,
          "signer": true
        },
        {
          "name": "owner"
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "goal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  111,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "goal.owner",
                "account": "goal"
              },
              {
                "kind": "account",
                "path": "goal.goalId",
                "account": "goal"
              }
            ]
          }
        },
        {
          "name": "usdcMint",
          "writable": true
        },
        {
          "name": "safe",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  97,
                  102,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "goal"
              }
            ]
          }
        },
        {
          "name": "mintAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  105,
                  110,
                  116,
                  95,
                  97,
                  117,
                  116,
                  104,
                  111,
                  114,
                  105,
                  116,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "rentReceiver",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "prices",
          "type": {
            "vec": "u64"
          }
        },
        {
          "name": "priceTs",
          "type": "i64"
        }
      ]
    },
    {
      "name": "closeGoal",
      "discriminator": [
        253,
        46,
        15,
        56,
        118,
        220,
        140,
        203
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "goal"
          ]
        },
        {
          "name": "goal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  111,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "account",
                "path": "goal.goalId",
                "account": "goal"
              }
            ]
          }
        },
        {
          "name": "safe",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  97,
                  102,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "goal"
              }
            ]
          }
        },
        {
          "name": "rentReceiver",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "createGoal",
      "discriminator": [
        229,
        63,
        42,
        239,
        1,
        226,
        219,
        196
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "goal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  111,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "arg",
                "path": "goalId"
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "safe",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  97,
                  102,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "goal"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "goalId",
          "type": "u64"
        },
        {
          "name": "name",
          "type": "string"
        },
        {
          "name": "target",
          "type": "u64"
        },
        {
          "name": "deadline",
          "type": "i64"
        },
        {
          "name": "autoClinch",
          "type": "bool"
        }
      ]
    },
    {
      "name": "deposit",
      "discriminator": [
        242,
        35,
        198,
        137,
        82,
        225,
        242,
        182
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "goal"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "goal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  111,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "account",
                "path": "goal.goalId",
                "account": "goal"
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "ownerUsdc",
          "writable": true
        },
        {
          "name": "safe",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  97,
                  102,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "goal"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "extendDeadline",
      "discriminator": [
        18,
        209,
        27,
        175,
        87,
        13,
        213,
        188
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "goal"
          ]
        },
        {
          "name": "goal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  111,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "account",
                "path": "goal.goalId",
                "account": "goal"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "newDeadline",
          "type": "i64"
        }
      ]
    },
    {
      "name": "faucet",
      "discriminator": [
        0,
        98,
        59,
        30,
        144,
        142,
        113,
        12
      ],
      "accounts": [
        {
          "name": "user",
          "signer": true
        },
        {
          "name": "payer",
          "docs": [
            "Pays fees and rent. Usually the backend, so judges need no devnet SOL."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "usdcMint",
          "writable": true
        },
        {
          "name": "mintAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  105,
                  110,
                  116,
                  95,
                  97,
                  117,
                  116,
                  104,
                  111,
                  114,
                  105,
                  116,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "userUsdc",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "user"
              },
              {
                "kind": "const",
                "value": [
                  6,
                  221,
                  246,
                  225,
                  215,
                  101,
                  161,
                  147,
                  217,
                  203,
                  225,
                  70,
                  206,
                  235,
                  121,
                  172,
                  28,
                  180,
                  133,
                  237,
                  95,
                  91,
                  55,
                  145,
                  58,
                  140,
                  245,
                  133,
                  126,
                  255,
                  0,
                  169
                ]
              },
              {
                "kind": "account",
                "path": "usdcMint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "faucetRecord",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  102,
                  97,
                  117,
                  99,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "user"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "associatedTokenProgram",
          "address": "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "initConfig",
      "discriminator": [
        23,
        235,
        115,
        232,
        168,
        96,
        1,
        231
      ],
      "accounts": [
        {
          "name": "admin",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "usdcMint",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  117,
                  115,
                  100,
                  99
                ]
              }
            ]
          }
        },
        {
          "name": "mintAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  105,
                  110,
                  116,
                  95,
                  97,
                  117,
                  116,
                  104,
                  111,
                  114,
                  105,
                  116,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "priceAuthority",
          "type": "pubkey"
        },
        {
          "name": "faucetAmount",
          "type": "u64"
        },
        {
          "name": "faucetCooldown",
          "type": "i64"
        }
      ]
    },
    {
      "name": "rebalance",
      "discriminator": [
        108,
        158,
        77,
        9,
        210,
        52,
        88,
        62
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "goal"
          ]
        },
        {
          "name": "priceAuthority",
          "signer": true
        },
        {
          "name": "payer",
          "docs": [
            "Pays rent if the Grow account is new. Usually the backend."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "goal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  111,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "account",
                "path": "goal.goalId",
                "account": "goal"
              }
            ]
          }
        },
        {
          "name": "usdcMint",
          "writable": true
        },
        {
          "name": "safe",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  97,
                  102,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "goal"
              }
            ]
          }
        },
        {
          "name": "mirror",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  105,
                  114,
                  114,
                  111,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "mirror.idHash",
                "account": "mirror"
              }
            ]
          }
        },
        {
          "name": "mirrorMint",
          "writable": true
        },
        {
          "name": "grow",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  114,
                  111,
                  119
                ]
              },
              {
                "kind": "account",
                "path": "goal"
              },
              {
                "kind": "account",
                "path": "mirrorMint"
              }
            ]
          }
        },
        {
          "name": "mintAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  105,
                  110,
                  116,
                  95,
                  97,
                  117,
                  116,
                  104,
                  111,
                  114,
                  105,
                  116,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "rentReceiver",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "side",
          "type": {
            "defined": {
              "name": "side"
            }
          }
        },
        {
          "name": "amount",
          "type": "u64"
        },
        {
          "name": "price",
          "type": "u64"
        },
        {
          "name": "priceTs",
          "type": "i64"
        }
      ]
    },
    {
      "name": "registerMirror",
      "discriminator": [
        22,
        136,
        130,
        144,
        170,
        118,
        114,
        220
      ],
      "accounts": [
        {
          "name": "priceAuthority",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "mirror",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  105,
                  114,
                  114,
                  111,
                  114
                ]
              },
              {
                "kind": "arg",
                "path": "idHash"
              }
            ]
          }
        },
        {
          "name": "mirrorMint",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  105,
                  114,
                  114,
                  111,
                  114,
                  95,
                  109,
                  105,
                  110,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "idHash"
              }
            ]
          }
        },
        {
          "name": "mintAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  105,
                  110,
                  116,
                  95,
                  97,
                  117,
                  116,
                  104,
                  111,
                  114,
                  105,
                  116,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "coingeckoId",
          "type": "string"
        },
        {
          "name": "idHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "decimals",
          "type": "u8"
        }
      ]
    },
    {
      "name": "setAutoClinch",
      "discriminator": [
        48,
        221,
        149,
        174,
        83,
        161,
        233,
        11
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "goal"
          ]
        },
        {
          "name": "goal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  111,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "account",
                "path": "goal.goalId",
                "account": "goal"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "enabled",
          "type": "bool"
        }
      ]
    },
    {
      "name": "updateConfig",
      "discriminator": [
        29,
        158,
        252,
        191,
        10,
        83,
        219,
        99
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "priceAuthority",
          "type": {
            "option": "pubkey"
          }
        },
        {
          "name": "faucetAmount",
          "type": {
            "option": "u64"
          }
        },
        {
          "name": "faucetCooldown",
          "type": {
            "option": "i64"
          }
        }
      ]
    },
    {
      "name": "withdraw",
      "discriminator": [
        183,
        18,
        70,
        156,
        148,
        109,
        161,
        34
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "goal"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "goal",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  111,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "account",
                "path": "goal.goalId",
                "account": "goal"
              }
            ]
          }
        },
        {
          "name": "usdcMint"
        },
        {
          "name": "safe",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  97,
                  102,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "goal"
              }
            ]
          }
        },
        {
          "name": "ownerUsdc",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "early",
          "type": "bool"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "config",
      "discriminator": [
        155,
        12,
        170,
        224,
        30,
        250,
        204,
        130
      ]
    },
    {
      "name": "faucetRecord",
      "discriminator": [
        181,
        214,
        230,
        141,
        21,
        65,
        171,
        108
      ]
    },
    {
      "name": "goal",
      "discriminator": [
        163,
        66,
        166,
        245,
        130,
        131,
        207,
        26
      ]
    },
    {
      "name": "mirror",
      "discriminator": [
        133,
        51,
        153,
        102,
        130,
        200,
        75,
        206
      ]
    }
  ],
  "events": [
    {
      "name": "clinched",
      "discriminator": [
        90,
        245,
        138,
        69,
        112,
        1,
        5,
        69
      ]
    },
    {
      "name": "deposited",
      "discriminator": [
        111,
        141,
        26,
        45,
        161,
        35,
        100,
        57
      ]
    },
    {
      "name": "faucetClaimed",
      "discriminator": [
        153,
        213,
        25,
        224,
        176,
        249,
        203,
        218
      ]
    },
    {
      "name": "goalClosed",
      "discriminator": [
        47,
        14,
        46,
        23,
        156,
        29,
        151,
        147
      ]
    },
    {
      "name": "goalCreated",
      "discriminator": [
        40,
        74,
        205,
        224,
        20,
        51,
        92,
        239
      ]
    },
    {
      "name": "goalUpdated",
      "discriminator": [
        249,
        249,
        50,
        204,
        145,
        41,
        41,
        3
      ]
    },
    {
      "name": "rebalanced",
      "discriminator": [
        74,
        101,
        57,
        244,
        181,
        179,
        52,
        182
      ]
    },
    {
      "name": "withdrawn",
      "discriminator": [
        20,
        89,
        223,
        198,
        194,
        124,
        219,
        13
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "mathOverflow",
      "msg": "Math overflow"
    },
    {
      "code": 6001,
      "name": "zeroPrice",
      "msg": "Price must be above zero"
    },
    {
      "code": 6002,
      "name": "stalePrice",
      "msg": "Price is too old"
    },
    {
      "code": 6003,
      "name": "futurePrice",
      "msg": "Price timestamp is in the future"
    },
    {
      "code": 6004,
      "name": "wrongPriceAuthority",
      "msg": "Signer is not the price authority"
    },
    {
      "code": 6005,
      "name": "notOwner",
      "msg": "Signer is not the goal owner"
    },
    {
      "code": 6006,
      "name": "ownerSignatureRequired",
      "msg": "Owner signature required when auto-clinch is off"
    },
    {
      "code": 6007,
      "name": "faucetCooldown",
      "msg": "Faucet cooldown is still active"
    },
    {
      "code": 6008,
      "name": "invalidName",
      "msg": "Name is empty or too long"
    },
    {
      "code": 6009,
      "name": "invalidCoingeckoId",
      "msg": "CoinGecko ID is empty or too long"
    },
    {
      "code": 6010,
      "name": "coingeckoIdHashMismatch",
      "msg": "CoinGecko ID does not match its hash"
    },
    {
      "code": 6011,
      "name": "invalidDecimals",
      "msg": "Mirror decimals must be 9 or less"
    },
    {
      "code": 6012,
      "name": "targetTooSmall",
      "msg": "Target is below the minimum"
    },
    {
      "code": 6013,
      "name": "deadlineInPast",
      "msg": "Deadline must be in the future"
    },
    {
      "code": 6014,
      "name": "deadlineNotLater",
      "msg": "New deadline must be later than the current one"
    },
    {
      "code": 6015,
      "name": "zeroAmount",
      "msg": "Amount must be above zero"
    },
    {
      "code": 6016,
      "name": "amountTooSmall",
      "msg": "Amount is too small to trade at this price"
    },
    {
      "code": 6017,
      "name": "insufficientSafe",
      "msg": "Not enough in Safe"
    },
    {
      "code": 6018,
      "name": "insufficientGrow",
      "msg": "Not enough of this pick in Grow"
    },
    {
      "code": 6019,
      "name": "wouldBreakClinch",
      "msg": "A clinched goal keeps its target in Safe"
    },
    {
      "code": 6020,
      "name": "tooManyPicks",
      "msg": "Goal already has the maximum number of picks"
    },
    {
      "code": 6021,
      "name": "notAPick",
      "msg": "Token is not a pick of this goal"
    },
    {
      "code": 6022,
      "name": "goalNotActive",
      "msg": "Goal is not active"
    },
    {
      "code": 6023,
      "name": "goalWithdrawn",
      "msg": "Goal has been withdrawn"
    },
    {
      "code": 6024,
      "name": "belowTarget",
      "msg": "Goal value is below the target"
    },
    {
      "code": 6025,
      "name": "picksMismatch",
      "msg": "Every pick must be priced, once each"
    },
    {
      "code": 6026,
      "name": "invalidAccount",
      "msg": "Account does not match the expected address"
    },
    {
      "code": 6027,
      "name": "deadlineNotReached",
      "msg": "Goal deadline has not passed; set early to withdraw now"
    },
    {
      "code": 6028,
      "name": "growNotEmpty",
      "msg": "Sell every Grow pick before withdrawing"
    },
    {
      "code": 6029,
      "name": "notWithdrawn",
      "msg": "Goal must be withdrawn before closing"
    },
    {
      "code": 6030,
      "name": "safeNotEmpty",
      "msg": "Safe still holds tokens"
    }
  ],
  "types": [
    {
      "name": "clinched",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "goal",
            "type": "pubkey"
          },
          {
            "name": "safe",
            "docs": [
              "Safe balance after the clinch (>= target)."
            ],
            "type": "u64"
          },
          {
            "name": "growValue",
            "docs": [
              "Value left growing, at the clinch prices."
            ],
            "type": "u64"
          },
          {
            "name": "raised",
            "docs": [
              "USDC raised by selling Grow."
            ],
            "type": "u64"
          },
          {
            "name": "byOwner",
            "type": "bool"
          },
          {
            "name": "at",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "config",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "priceAuthority",
            "docs": [
              "Backend key that co-signs every price. Different from admin."
            ],
            "type": "pubkey"
          },
          {
            "name": "usdcMint",
            "type": "pubkey"
          },
          {
            "name": "faucetAmount",
            "docs": [
              "Test USDC base units minted per faucet claim."
            ],
            "type": "u64"
          },
          {
            "name": "faucetCooldown",
            "docs": [
              "Seconds between faucet claims per wallet."
            ],
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "usdcMintBump",
            "type": "u8"
          },
          {
            "name": "mintAuthorityBump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "deposited",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "goal",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "at",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "faucetClaimed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "user",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "at",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "faucetRecord",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "user",
            "type": "pubkey"
          },
          {
            "name": "lastClaim",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "goal",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "goalId",
            "type": "u64"
          },
          {
            "name": "name",
            "type": "string"
          },
          {
            "name": "target",
            "docs": [
              "Target in test USDC base units."
            ],
            "type": "u64"
          },
          {
            "name": "deadline",
            "docs": [
              "Unix seconds."
            ],
            "type": "i64"
          },
          {
            "name": "autoClinch",
            "type": "bool"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "goalStatus"
              }
            }
          },
          {
            "name": "picks",
            "docs": [
              "Mirror mints currently held in Grow (one Grow token account each)."
            ],
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "deposited",
            "docs": [
              "Lifetime totals, for honest history."
            ],
            "type": "u64"
          },
          {
            "name": "withdrawn",
            "type": "u64"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "clinchedAt",
            "type": "i64"
          },
          {
            "name": "rentPayer",
            "docs": [
              "Who paid rent for the goal accounts; gets it back on close."
            ],
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "goalClosed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "goal",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "goalCreated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "goal",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "goalId",
            "type": "u64"
          },
          {
            "name": "target",
            "type": "u64"
          },
          {
            "name": "deadline",
            "type": "i64"
          },
          {
            "name": "autoClinch",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "goalStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "active"
          },
          {
            "name": "clinched"
          },
          {
            "name": "withdrawn"
          }
        ]
      }
    },
    {
      "name": "goalUpdated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "goal",
            "type": "pubkey"
          },
          {
            "name": "deadline",
            "type": "i64"
          },
          {
            "name": "autoClinch",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "mirror",
      "docs": [
        "A devnet mirror of a CoinGecko-priced token. Minted and burned by the",
        "program at the co-signed CoinGecko price."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "coingeckoId",
            "type": "string"
          },
          {
            "name": "idHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "decimals",
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "rebalanced",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "goal",
            "type": "pubkey"
          },
          {
            "name": "mirrorMint",
            "type": "pubkey"
          },
          {
            "name": "side",
            "type": {
              "defined": {
                "name": "side"
              }
            }
          },
          {
            "name": "usdcAmount",
            "type": "u64"
          },
          {
            "name": "tokenAmount",
            "type": "u64"
          },
          {
            "name": "price",
            "type": "u64"
          },
          {
            "name": "priceTs",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "side",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "buy"
          },
          {
            "name": "sell"
          }
        ]
      }
    },
    {
      "name": "withdrawn",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "goal",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "early",
            "type": "bool"
          },
          {
            "name": "at",
            "type": "i64"
          }
        ]
      }
    }
  ],
  "constants": [
    {
      "name": "configSeed",
      "type": "bytes",
      "value": "[99, 111, 110, 102, 105, 103]"
    },
    {
      "name": "faucetSeed",
      "type": "bytes",
      "value": "[102, 97, 117, 99, 101, 116]"
    },
    {
      "name": "goalSeed",
      "type": "bytes",
      "value": "[103, 111, 97, 108]"
    },
    {
      "name": "growSeed",
      "type": "bytes",
      "value": "[103, 114, 111, 119]"
    },
    {
      "name": "maxMirrorDecimals",
      "type": "u8",
      "value": "9"
    },
    {
      "name": "maxPriceAgeSecs",
      "docs": [
        "A co-signed price older than this is rejected."
      ],
      "type": "i64",
      "value": "120"
    },
    {
      "name": "maxPriceSkewSecs",
      "docs": [
        "A price timestamp this far in the future is rejected (clock skew allowance)."
      ],
      "type": "i64",
      "value": "30"
    },
    {
      "name": "mintAuthoritySeed",
      "type": "bytes",
      "value": "[109, 105, 110, 116, 95, 97, 117, 116, 104, 111, 114, 105, 116, 121]"
    },
    {
      "name": "minTarget",
      "docs": [
        "Smallest goal target: $10."
      ],
      "type": "u64",
      "value": "10000000"
    },
    {
      "name": "mirrorMintSeed",
      "type": "bytes",
      "value": "[109, 105, 114, 114, 111, 114, 95, 109, 105, 110, 116]"
    },
    {
      "name": "mirrorSeed",
      "type": "bytes",
      "value": "[109, 105, 114, 114, 111, 114]"
    },
    {
      "name": "priceScale",
      "docs": [
        "Prices are USD per one whole token, scaled by 10^12.",
        "$1 = 1_000_000_000_000. $0.00001 (a memecoin) = 10_000_000."
      ],
      "type": "u64",
      "value": "1000000000000"
    },
    {
      "name": "safeSeed",
      "type": "bytes",
      "value": "[115, 97, 102, 101]"
    },
    {
      "name": "usdcDecimals",
      "docs": [
        "Test USDC has 6 decimals, like real USDC."
      ],
      "type": "u8",
      "value": "6"
    },
    {
      "name": "usdcMintSeed",
      "type": "bytes",
      "value": "[117, 115, 100, 99]"
    }
  ]
};
