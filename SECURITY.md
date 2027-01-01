# How we check extensions

## The bot

The bot reads the files in your pull request. It doesn't install or run them, and it uses the tools on
`main`, not the ones in the pull request.

| It rejects                                           | It asks a person to look closer at                 |
| ---------------------------------------------------- | -------------------------------------------------- |
| compiled code, programs and links                    | scripts that start other programs                  |
| code people can't read                               | scripts that go online                             |
| code built from text, or downloaded and run          | scripts that write, move or delete files           |
| changes to the registry or to Windows startup        | scripts that read the clipboard or system details  |
| anything that changes Windows security settings      | panels that use the network or change mpv settings |
| paths where browsers keep passwords and cookies      | updates that can do more than the last version     |
| permissions you don't use, or use without asking for | files hosted in another project                    |

The rules are in `dangers.json` (code) and `rules.json` (everything else). There's an example of each in
`tests/security.test.mjs`. We run the check on every listed extension again once a week.

## What the bot misses

It only finds things that are written in plain sight. Someone who really wants to can hide what their
code does, so a clean report doesn't mean an extension is safe. That's why a maintainer reads the code
too.

Panels have a second safeguard: Longtake runs them in a sandbox, so they can't do more than their
permissions allow. mpv scripts don't have one, and Longtake says so before you install them.

## Reporting a harmful extension

Write to contact@longtakeplayer.com, or use **Report a vulnerability** on GitHub. We add the extension to
`withdrawn.json`. After that nobody can install it, and Longtake turns it off on PCs that have it the
next time it loads the list.
