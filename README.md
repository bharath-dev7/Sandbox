# Linux File Permission Sandbox

An interactive Linux file permission learning sandbox built to showcase foundational Linux administration skills (`chmod`, `chown`, `chgrp`, `umask`, `ls -l`, and special permission bits: **SUID**, **SGID**, and **Sticky Bit**).

- **Live Web Sandbox (GitHub Pages):** `https://bharath-dev7.github.io/Sandbox/` *(once GitHub Pages is enabled with Source: GitHub Actions)*
- **Repository:** [bharath-dev7/Sandbox](https://github.com/bharath-dev7/Sandbox)

## Features

### 1. Interactive Web Sandbox (`web/`)
- **Visual Permission Matrix:** Toggle `r`, `w`, `x` bits for Owner (`u`), Group (`g`), and Others (`o`) plus special bits (**SUID**, **SGID**, **Sticky Bit**) with live octal (`0755`), symbolic (`-rwxr-xr-x`), `ls -l` preview, and plain-English explanations.
- **Simulated Linux Shell:** Practice `ls -l`, `chmod` (octal and symbolic), `chown`, `chgrp`, `umask`, `touch`, `mkdir`, `stat`, `cat`, and `./deploy.sh` execution checks with command history and Tab autocomplete.
- **8 Guided Challenges:** Progressive hands-on scenarios with hints and instant verification.
- **Cheat Sheet:** Quick reference for octal values, symbolic syntax, special bits, and `umask`.

### 2. Real Bash CLI Sandbox (`cli/`)
Want to practice on a real Linux filesystem? Run the included Bash sandbox script! It creates an isolated temporary directory in `/tmp`, populates sample files, and automatically cleans up when you type `exit`.

```bash
./cli/sandbox.sh
```

Inside the interactive sandbox shell, you have helper commands:
- `show_tasks` — View the 5 hands-on permission tasks
- `check_progress` — Verify your `chmod` results using real `stat` checks
- `reset_sandbox` — Restore initial file permissions

To run the automated CLI smoke test:
```bash
./cli/verify.sh
```

## Project Structure

```text
.
├── .github/workflows/
│   └── deploy-pages.yml   # CI verification + GitHub Pages deployment
├── cli/
│   ├── sandbox.sh         # Real temporary Linux permission practice shell
│   └── verify.sh          # Automated syntax & smoke test
├── web/
│   ├── index.html         # Sandbox UI structure
│   ├── styles.css         # Responsive dark-slate theme
│   └── app.js             # Permission engine, simulated shell & challenges
└── README.md
```

## Deployment (GitHub Pages)

1. Push changes to the `main` branch.
2. In GitHub, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions** (if not already enabled).
3. The `.github/workflows/deploy-pages.yml` workflow will automatically verify the CLI scripts and deploy `./web` to GitHub Pages.