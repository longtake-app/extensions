# How extensions are looked at

## What the bot does

It takes a pull request as plain files, with the tools of `main`. Nothing that was handed in is run.

| It refuses                                                 | It points out to the reader                      |
| ---------------------------------------------------------- | ------------------------------------------------ |
| native code, programs and links                            | a script that runs other programs                |
| code that a person cannot read                             | a script that reaches the network                |
| code made out of text, or fetched and run                  | a script that writes, moves or deletes files     |
| changes to the registry or to what starts with Windows     | a script that reads the clipboard or the system  |
| anything that touches the protection of the PC             | a panel that uses the network or settings of mpv |
| places where passwords and cookies lie                     | a new version that can do more than the last     |
| a permission that is never used, or used and not asked for | files that lie with another project              |

The rules are data: `dangers.json` for the code and `rules.json` for the rest. `tests/security.test.mjs`
holds an example of each.

Everything that is listed is read again every week, in case a rule is new.

## What it cannot do

It finds what is written openly. Somebody who takes pains can hide what code does from any such check,
so a clear report is not a proof. That is why a person reads every extension, why code that cannot be
read is refused, and why Longtake says of every mpv script that it can do everything on the PC.

Panels are shut in by Longtake itself: whatever their code tries, they reach only what their
permissions allow.

## When something bad gets through

Write to longtake@phu-space.com, or use **Report a vulnerability** on this project. The extension goes
into `withdrawn.json`. From then on it cannot be added, and Longtake switches it off where it is
installed as soon as it reads the list again.
