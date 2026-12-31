# Longtake extensions

The extensions that Longtake shows under **Extensions, Browse** and on
[longtake.phu-space.com/extensions](https://longtake.phu-space.com/extensions/). Anybody can hand one
in.

## Hand one in

1. Fork this project and begin from a template (Node 22.2 or newer, nothing to install):

   ```bash
   npm run new -- yourname.film-clock panel
   ```

   The kinds are `panel` (a page beside the film), `effect` (a shader) and `script` (Lua or
   JavaScript for mpv).

2. Write it. [How extensions work](https://longtake.phu-space.com/documentation/extensions/) and
   [everything a panel can call](https://longtake.phu-space.com/documentation/interface/).
3. Try it: in Longtake, **Extensions, Add extension, From folder**, and choose the `files` folder.
4. Check it and open a pull request:

   ```bash
   npm run check -- yourname.film-clock
   ```

## What a folder holds

```
extensions/yourname.film-clock/
  files/            the extension, with extension.json
  listing.json      the licence: { "licence": "MIT" }
  icon.png          256 by 256, if you have one; without it the icon of extension.json is shown
  pictures/1.jpg    up to three, 1280 by 720, PNG or JPG
  LICENSE           if your licence asks for it
```

A new version is a pull request that changes the files and raises `version`. A shader or script that
lies in another project on GitHub can be named in `listing.json` instead of copied: `downloads` holds
the address at one fixed version and the SHA-256 of the file.

## How it is looked at

A bot reads every pull request and writes down what it found. [What it looks for](SECURITY.md) is
open. Then a person reads the code. Only what both let pass is listed, and Longtake takes exactly the
files that were read: each has its SHA-256 in the list.

Longtake asks before it adds anything, and shows what the extension will be able to do.

## Licence

The tools and templates are under the MIT licence. Each extension has its own.
