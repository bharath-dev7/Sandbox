(() => {
  "use strict";

  const CURRENT_USER = "bharath";
  const CURRENT_GROUPS = ["bharath", "devs"];

  const INITIAL_FILES = () => ({
    "README.md": {
      type: "-",
      mode: 0o0644,
      owner: "bharath",
      group: "devs",
      size: 512,
      content: "# Linux Permission Sandbox\nPractice chmod, chown, chgrp, and umask safely!\n",
    },
    "deploy.sh": {
      type: "-",
      mode: 0o0644,
      owner: "bharath",
      group: "devs",
      size: 1024,
      content: "#!/usr/bin/env bash\necho 'Deploying application...'\n",
    },
    "secrets.key": {
      type: "-",
      mode: 0o0644,
      owner: "bharath",
      group: "bharath",
      size: 1679,
      content: "-----BEGIN OPENSSH PRIVATE KEY-----\n[REDACTED DEMO KEY]\n-----END OPENSSH PRIVATE KEY-----\n",
    },
    "shared": {
      type: "d",
      mode: 0o0755,
      owner: "bharath",
      group: "devs",
      size: 4096,
      content: null,
    },
    "backup-tool": {
      type: "-",
      mode: 0o0755,
      owner: "root",
      group: "root",
      size: 24576,
      content: "[ELF binary: simulated backup utility]",
    },
    "notes.txt": {
      type: "-",
      mode: 0o0640,
      owner: "bharath",
      group: "devs",
      size: 256,
      content: "Team notes: remember to use chmod 600 on private keys.\n",
    },
  });

  const CHALLENGES = [
    {
      id: "exec-script",
      level: "Beginner",
      title: "Make deploy.sh executable",
      desc: "Right now deploy.sh has mode 0644. Grant execute permission so it can run (target: 0755 or at least owner +x).",
      hint: "Run: chmod +x deploy.sh  (or chmod 755 deploy.sh)",
      verify: (s) => {
        const f = s.files["deploy.sh"];
        return f && (f.mode & 0o100) !== 0 && (f.mode & 0o777) === 0o755;
      },
    },
    {
      id: "lock-key",
      level: "Beginner",
      title: "Lock down SSH private key",
      desc: "secrets.key is readable by group and others (0644). Restrict it so only the owner can read and write it (0600).",
      hint: "Run: chmod 600 secrets.key  (or chmod go= secrets.key)",
      verify: (s) => {
        const f = s.files["secrets.key"];
        return f && (f.mode & 0o7777) === 0o600;
      },
    },
    {
      id: "read-only-notes",
      level: "Beginner",
      title: "Make README.md read-only for everyone",
      desc: "Protect README.md from accidental edits by setting its permissions to 0444 (r--r--r--).",
      hint: "Run: chmod 444 README.md  (or chmod a-w README.md)",
      verify: (s) => {
        const f = s.files["README.md"];
        return f && (f.mode & 0o7777) === 0o0444;
      },
    },
    {
      id: "umask-027",
      level: "Intermediate",
      title: "Harden default umask to 027",
      desc: "Set umask to 027 so newly created files have no permissions for others, then create a new file named app.conf with touch.",
      hint: "Run: umask 027  and then: touch app.conf",
      verify: (s) => {
        const f = s.files["app.conf"];
        return s.umask === 0o027 && f && (f.mode & 0o777) === 0o640;
      },
    },
    {
      id: "change-group",
      level: "Intermediate",
      title: "Transfer ownership of notes.txt",
      desc: "Change the group of notes.txt to 'admins' using chgrp or chown.",
      hint: "Run: chgrp admins notes.txt  (or chown :admins notes.txt)",
      verify: (s) => {
        const f = s.files["notes.txt"];
        return f && f.group === "admins";
      },
    },
    {
      id: "suid-binary",
      level: "Advanced",
      title: "Enable SUID on backup-tool",
      desc: "Set the SUID bit on backup-tool while keeping 755 base permissions (target mode: 4755).",
      hint: "Run: chmod 4755 backup-tool  (or chmod u+s backup-tool)",
      verify: (s) => {
        const f = s.files["backup-tool"];
        return f && (f.mode & 0o7777) === 0o4755;
      },
    },
    {
      id: "sgid-dir",
      level: "Advanced",
      title: "Configure SGID team directory",
      desc: "Set SGID and group write on the 'shared' directory so team files inherit the group (target mode: 2775).",
      hint: "Run: chmod 2775 shared",
      verify: (s) => {
        const f = s.files["shared"];
        return f && f.type === "d" && (f.mode & 0o7777) === 0o2775;
      },
    },
    {
      id: "sticky-dir",
      level: "Advanced",
      title: "Create a /tmp-style Sticky directory",
      desc: "Create a directory named 'dropbox' (mkdir dropbox) and set mode 1777 so anyone can write but only owners can delete.",
      hint: "Run: mkdir dropbox  then: chmod 1777 dropbox",
      verify: (s) => {
        const f = s.files["dropbox"];
        return f && f.type === "d" && (f.mode & 0o7777) === 0o1777;
      },
    },
  ];

  // Application state
  const state = {
    files: INITIAL_FILES(),
    umask: 0o022,
    selectedFile: "deploy.sh",
    matrixType: "-",
    matrixMode: 0o0644,
    activeChallengeId: null,
    completedChallenges: loadCompleted(),
    history: [],
    historyIdx: -1,
  };

  function loadCompleted() {
    try {
      const raw = localStorage.getItem("linux_perm_sandbox_completed");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveCompleted() {
    try {
      localStorage.setItem(
        "linux_perm_sandbox_completed",
        JSON.stringify(state.completedChallenges)
      );
    } catch {
      // ignore storage errors
    }
  }

  // Permission formatting helpers
  function modeToOctal(mode) {
    return (mode & 0o7777).toString(8).padStart(4, "0");
  }

  function modeToSymbolic(type, mode) {
    const suid = (mode & 0o4000) !== 0;
    const sgid = (mode & 0o2000) !== 0;
    const sticky = (mode & 0o1000) !== 0;

    const u = [
      mode & 0o400 ? "r" : "-",
      mode & 0o200 ? "w" : "-",
      suid ? (mode & 0o100 ? "s" : "S") : mode & 0o100 ? "x" : "-",
    ].join("");

    const g = [
      mode & 0o040 ? "r" : "-",
      mode & 0o020 ? "w" : "-",
      sgid ? (mode & 0o010 ? "s" : "S") : mode & 0o010 ? "x" : "-",
    ].join("");

    const o = [
      mode & 0o004 ? "r" : "-",
      mode & 0o002 ? "w" : "-",
      sticky ? (mode & 0o001 ? "t" : "T") : mode & 0o001 ? "x" : "-",
    ].join("");

    return `${type}${u}${g}${o}`;
  }

  function explainMode(type, mode) {
    const isDir = type === "d";
    const describeTriad = (label, bits) => {
      const caps = [];
      if (bits & 4) caps.push(isDir ? "list contents" : "read");
      if (bits & 2) caps.push(isDir ? "create/delete entries" : "modify");
      if (bits & 1) caps.push(isDir ? "enter/traverse (cd)" : "execute");
      return `${label}: ${caps.length ? caps.join(", ") : "no access"}`;
    };

    const items = [
      describeTriad("Owner (u)", (mode >> 6) & 7),
      describeTriad("Group (g)", (mode >> 3) & 7),
      describeTriad("Others (o)", mode & 7),
    ];

    if (mode & 0o4000) {
      items.push("SUID (4): Runs with the file owner's privileges.");
    }
    if (mode & 0o2000) {
      items.push(
        isDir
          ? "SGID (2): New files inside inherit the directory's group."
          : "SGID (2): Runs with the file group's privileges."
      );
    }
    if (mode & 0o1000) {
      items.push(
        isDir
          ? "Sticky Bit (1): Users can only delete/rename files they own."
          : "Sticky Bit (1): Legacy bit on regular files."
      );
    }
    return items;
  }

  // Symbolic chmod parser: e.g. u+x, go-w, a=rx, +t, u+rwx,g+rx,o-rwx
  function applySymbolicChmod(currentMode, expr) {
    const clauses = expr.split(",");
    let mode = currentMode;

    for (const clause of clauses) {
      const m = clause.match(/^([ugoa]*)([+-=])([rwxstX]*)$/);
      if (!m) return null;

      let [, who, op, perms] = m;
      if (!who) who = "a";

      const applyU = who.includes("u") || who.includes("a");
      const applyG = who.includes("g") || who.includes("a");
      const applyO = who.includes("o") || who.includes("a");

      let mask = 0;
      if (perms.includes("r")) {
        if (applyU) mask |= 0o400;
        if (applyG) mask |= 0o040;
        if (applyO) mask |= 0o004;
      }
      if (perms.includes("w")) {
        if (applyU) mask |= 0o200;
        if (applyG) mask |= 0o020;
        if (applyO) mask |= 0o002;
      }
      if (perms.includes("x") || perms.includes("X")) {
        if (applyU) mask |= 0o100;
        if (applyG) mask |= 0o010;
        if (applyO) mask |= 0o001;
      }
      if (perms.includes("s")) {
        if (applyU) mask |= 0o4000;
        if (applyG) mask |= 0o2000;
      }
      if (perms.includes("t")) {
        mask |= 0o1000;
      }

      if (op === "+") {
        mode |= mask;
      } else if (op === "-") {
        mode &= ~mask;
      } else if (op === "=") {
        let clearMask = 0;
        if (applyU) clearMask |= 0o4700;
        if (applyG) clearMask |= 0o2070;
        if (applyO) clearMask |= 0o1007;
        mode = (mode & ~clearMask) | mask;
      }
    }
    return mode;
  }

  // DOM References
  const el = {
    tabButtons: document.querySelectorAll(".tab-btn"),
    tabPanels: document.querySelectorAll(".tab-panel"),
    resetAllBtn: document.getElementById("btn-reset-all"),
    targetSelect: document.getElementById("calc-target-select"),
    applyToFsBtn: document.getElementById("btn-apply-to-fs"),
    typeFileBtn: document.getElementById("type-file"),
    typeDirBtn: document.getElementById("type-dir"),
    octalInput: document.getElementById("octal-input"),
    symbolicOutput: document.getElementById("symbolic-output"),
    chmodCmdOutput: document.getElementById("chmod-cmd-output"),
    copyChmodBtn: document.getElementById("btn-copy-chmod"),
    lsPreviewLine: document.getElementById("ls-preview-line"),
    explanationList: document.getElementById("perm-explanation-list"),
    digitSpecial: document.getElementById("digit-special"),
    digitU: document.getElementById("digit-u"),
    digitG: document.getElementById("digit-g"),
    digitO: document.getElementById("digit-o"),
    termOutput: document.getElementById("terminal-output"),
    termForm: document.getElementById("terminal-form"),
    termInput: document.getElementById("terminal-input"),
    termUmask: document.getElementById("term-umask"),
    clearTermBtn: document.getElementById("btn-clear-term"),
    fsList: document.getElementById("fs-list"),
    challengesGrid: document.getElementById("challenges-grid"),
    challengeBadge: document.getElementById("challenge-badge"),
    progressText: document.getElementById("challenges-progress-text"),
    banner: document.getElementById("active-challenge-banner"),
    bannerLevel: document.getElementById("banner-challenge-level"),
    bannerTitle: document.getElementById("banner-challenge-title"),
    bannerDesc: document.getElementById("banner-challenge-desc"),
    bannerFeedback: document.getElementById("banner-challenge-feedback"),
    bannerHintBtn: document.getElementById("btn-banner-hint"),
    bannerCheckBtn: document.getElementById("btn-banner-check"),
    bannerCloseBtn: document.getElementById("btn-banner-close"),
  };

  // Sync Matrix UI from state.matrixMode & state.matrixType
  function renderMatrix() {
    const mode = state.matrixMode;
    const type = state.matrixType;

    el.typeFileBtn.classList.toggle("active", type === "-");
    el.typeDirBtn.classList.toggle("active", type === "d");

    const sDigit = (mode >> 9) & 7;
    const uDigit = (mode >> 6) & 7;
    const gDigit = (mode >> 3) & 7;
    const oDigit = mode & 7;

    el.digitSpecial.textContent = sDigit;
    el.digitU.textContent = uDigit;
    el.digitG.textContent = gDigit;
    el.digitO.textContent = oDigit;

    const map = [
      ["bit-ur", uDigit & 4],
      ["bit-uw", uDigit & 2],
      ["bit-ux", uDigit & 1],
      ["bit-gr", gDigit & 4],
      ["bit-gw", gDigit & 2],
      ["bit-gx", gDigit & 1],
      ["bit-or", oDigit & 4],
      ["bit-ow", oDigit & 2],
      ["bit-ox", oDigit & 1],
      ["bit-suid", sDigit & 4],
      ["bit-sgid", sDigit & 2],
      ["bit-sticky", sDigit & 1],
    ];
    for (const [id, checked] of map) {
      const box = document.getElementById(id);
      if (box) box.checked = Boolean(checked);
    }

    const oct = modeToOctal(mode);
    const shortOct = sDigit === 0 ? oct.slice(1) : oct;
    const sym = modeToSymbolic(type, mode);

    if (document.activeElement !== el.octalInput) {
      el.octalInput.value = oct;
    }
    el.symbolicOutput.textContent = sym;

    const targetName = state.selectedFile || "file.txt";
    const fileObj = state.files[targetName];
    const owner = fileObj ? fileObj.owner : CURRENT_USER;
    const group = fileObj ? fileObj.group : "devs";
    const size = fileObj ? fileObj.size : 1024;

    el.chmodCmdOutput.textContent = `chmod ${shortOct} ${targetName}`;
    el.lsPreviewLine.textContent = `${sym} 1 ${owner.padEnd(7)} ${group.padEnd(6)} ${String(size).padStart(5)} Dec 25 10:00 ${targetName}`;

    el.explanationList.innerHTML = "";
    for (const line of explainMode(type, mode)) {
      const li = document.createElement("li");
      li.textContent = line;
      el.explanationList.appendChild(li);
    }
  }

  function renderFs() {
    const names = Object.keys(state.files).sort((a, b) => {
      const da = state.files[a].type === "d" ? 0 : 1;
      const db = state.files[b].type === "d" ? 0 : 1;
      return da - db || a.localeCompare(b);
    });

    // Update select dropdown
    const prev = state.selectedFile;
    el.targetSelect.innerHTML = "";
    for (const name of names) {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = state.files[name].type === "d" ? `${name}/` : name;
      el.targetSelect.appendChild(opt);
    }
    if (names.includes(prev)) {
      el.targetSelect.value = prev;
    } else if (names.length) {
      state.selectedFile = names[0];
      el.targetSelect.value = names[0];
    }

    // Update visual list
    el.fsList.innerHTML = "";
    for (const name of names) {
      const f = state.files[name];
      const item = document.createElement("div");
      item.className = `fs-item${name === state.selectedFile ? " selected" : ""}`;
      item.tabIndex = 0;

      const left = document.createElement("div");
      left.className = "fs-item-left";

      const permSpan = document.createElement("span");
      permSpan.className = "fs-perm";
      permSpan.textContent = modeToSymbolic(f.type, f.mode);

      const nameSpan = document.createElement("span");
      nameSpan.className = `fs-name${f.type === "d" ? " is-dir" : ""}`;
      nameSpan.textContent = f.type === "d" ? `${name}/` : name;

      left.append(permSpan, nameSpan);

      const meta = document.createElement("span");
      meta.className = "fs-meta";
      meta.textContent = `${f.owner}:${f.group} (${modeToOctal(f.mode)})`;

      item.append(left, meta);
      item.addEventListener("click", () => selectFileInMatrix(name));
      item.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectFileInMatrix(name);
        }
      });
      el.fsList.appendChild(item);
    }

    el.termUmask.textContent = state.umask.toString(8).padStart(4, "0");
  }

  function selectFileInMatrix(name) {
    const f = state.files[name];
    if (!f) return;
    state.selectedFile = name;
    state.matrixType = f.type;
    state.matrixMode = f.mode;
    renderFs();
    renderMatrix();
  }

  // Terminal Helpers
  function appendTerm(text, cls = "") {
    const div = document.createElement("div");
    div.className = `term-line ${cls}`.trim();
    div.textContent = text;
    el.termOutput.appendChild(div);
    el.termOutput.scrollTop = el.termOutput.scrollHeight;
  }

  function formatLsLine(name, f) {
    const sym = modeToSymbolic(f.type, f.mode);
    const display = f.type === "d" ? `${name}/` : name;
    return `${sym}  1 ${f.owner.padEnd(8)} ${f.group.padEnd(7)} ${String(f.size).padStart(5)} Dec 25 10:00 ${display}`;
  }

  function canRead(f) {
    if (f.owner === CURRENT_USER) return (f.mode & 0o400) !== 0;
    if (CURRENT_GROUPS.includes(f.group)) return (f.mode & 0o040) !== 0;
    return (f.mode & 0o004) !== 0;
  }

  function canExec(f) {
    if (f.owner === CURRENT_USER) return (f.mode & 0o100) !== 0;
    if (CURRENT_GROUPS.includes(f.group)) return (f.mode & 0o010) !== 0;
    return (f.mode & 0o001) !== 0;
  }

  function runCommand(raw) {
    const trimmed = raw.trim();
    appendTerm(`bharath@sandbox:~/sandbox$ ${trimmed}`, "cmd");
    if (!trimmed) return;

    state.history.push(trimmed);
    state.historyIdx = state.history.length;

    const parts = trimmed.split(/\s+/);
    const cmd = parts[0];
    const args = parts.slice(1);

    switch (cmd) {
      case "help": {
        appendTerm(
          [
            "Available commands:",
            "  ls [-l|-la] [file]       List files and permissions",
            "  chmod <mode> <file>      Change permissions (octal: 755, 4755 or symbolic: u+x, go-w)",
            "  chown <user>[:grp] <f>   Change owner (and optionally group)",
            "  chgrp <group> <file>     Change group ownership",
            "  umask [0022]             Show or set default permission mask",
            "  stat <file>              Show detailed permission & ownership info",
            "  touch <file>             Create a new empty file using current umask",
            "  mkdir <dir>              Create a new directory using current umask",
            "  cat <file>               Read file contents (checks read permission)",
            "  ./<file>                 Execute a file (checks execute permission)",
            "  id / whoami / pwd        Show user, groups, and current directory",
            "  clear / reset            Clear terminal or reset entire sandbox",
          ].join("\n"),
          "info"
        );
        break;
      }
      case "clear":
        el.termOutput.innerHTML = "";
        break;
      case "reset":
        resetSandbox();
        break;
      case "whoami":
        appendTerm(CURRENT_USER);
        break;
      case "id":
        appendTerm(`uid=1000(${CURRENT_USER}) gid=1000(${CURRENT_USER}) groups=1000(${CURRENT_USER}),1001(devs)`);
        break;
      case "pwd":
        appendTerm("/home/bharath/sandbox");
        break;
      case "ls": {
        const flags = args.filter((a) => a.startsWith("-")).join("");
        const targets = args.filter((a) => !a.startsWith("-"));
        const longFmt = flags.includes("l");
        const names = targets.length
          ? targets
          : Object.keys(state.files).sort();

        if (longFmt) {
          appendTerm(`total ${names.length * 4}`, "muted");
        }
        for (const name of names) {
          const clean = name.replace(/\/$/, "");
          const f = state.files[clean];
          if (!f) {
            appendTerm(`ls: cannot access '${name}': No such file or directory`, "err");
            continue;
          }
          if (longFmt) {
            appendTerm(formatLsLine(clean, f));
          } else {
            appendTerm(f.type === "d" ? `${clean}/` : clean);
          }
        }
        break;
      }
      case "chmod": {
        if (args.length < 2) {
          appendTerm("chmod: missing operand. Usage: chmod <mode> <file>", "err");
          break;
        }
        const modeArg = args[0];
        const target = args[1].replace(/\/$/, "");
        const f = state.files[target];
        if (!f) {
          appendTerm(`chmod: cannot access '${target}': No such file or directory`, "err");
          break;
        }

        let nextMode = null;
        if (/^[0-7]{3,4}$/.test(modeArg)) {
          nextMode = parseInt(modeArg, 8);
        } else {
          nextMode = applySymbolicChmod(f.mode, modeArg);
        }

        if (nextMode === null) {
          appendTerm(`chmod: invalid mode '${modeArg}'`, "err");
          break;
        }

        f.mode = nextMode;
        selectFileInMatrix(target);
        appendTerm(
          `Updated '${target}' -> ${modeToSymbolic(f.type, f.mode)} (${modeToOctal(f.mode)})`,
          "muted"
        );
        break;
      }
      case "chown": {
        if (args.length < 2) {
          appendTerm("chown: missing operand. Usage: chown <user>[:group] <file>", "err");
          break;
        }
        const [ownerSpec, targetRaw] = args;
        const target = targetRaw.replace(/\/$/, "");
        const f = state.files[target];
        if (!f) {
          appendTerm(`chown: cannot access '${target}': No such file or directory`, "err");
          break;
        }
        const [newOwner, newGroup] = ownerSpec.split(":");
        if (newOwner) f.owner = newOwner;
        if (newGroup) f.group = newGroup;
        selectFileInMatrix(target);
        appendTerm(`Updated owner of '${target}' -> ${f.owner}:${f.group}`, "muted");
        break;
      }
      case "chgrp": {
        if (args.length < 2) {
          appendTerm("chgrp: missing operand. Usage: chgrp <group> <file>", "err");
          break;
        }
        const [newGroup, targetRaw] = args;
        const target = targetRaw.replace(/\/$/, "");
        const f = state.files[target];
        if (!f) {
          appendTerm(`chgrp: cannot access '${target}': No such file or directory`, "err");
          break;
        }
        f.group = newGroup;
        selectFileInMatrix(target);
        appendTerm(`Updated group of '${target}' -> ${f.group}`, "muted");
        break;
      }
      case "umask": {
        if (args.length === 0) {
          appendTerm(state.umask.toString(8).padStart(4, "0"));
          break;
        }
        if (!/^[0-7]{3,4}$/.test(args[0])) {
          appendTerm(`umask: '${args[0]}': octal number out of range`, "err");
          break;
        }
        state.umask = parseInt(args[0], 8) & 0o777;
        renderFs();
        appendTerm(`umask set to ${state.umask.toString(8).padStart(4, "0")}`, "muted");
        break;
      }
      case "touch": {
        if (!args[0]) {
          appendTerm("touch: missing file operand", "err");
          break;
        }
        const name = args[0].replace(/\/$/, "");
        if (!state.files[name]) {
          const mode = 0o666 & ~state.umask;
          state.files[name] = {
            type: "-",
            mode,
            owner: CURRENT_USER,
            group: CURRENT_USER,
            size: 0,
            content: "",
          };
          appendTerm(`Created '${name}' with mode ${modeToOctal(mode)} (from 0666 & ~${state.umask.toString(8).padStart(4, "0")})`, "muted");
        } else {
          appendTerm(`Updated timestamp on '${name}'`, "muted");
        }
        selectFileInMatrix(name);
        break;
      }
      case "mkdir": {
        if (!args[0]) {
          appendTerm("mkdir: missing operand", "err");
          break;
        }
        const name = args[0].replace(/\/$/, "");
        if (state.files[name]) {
          appendTerm(`mkdir: cannot create directory '${name}': File exists`, "err");
          break;
        }
        const mode = 0o777 & ~state.umask;
        state.files[name] = {
          type: "d",
          mode,
          owner: CURRENT_USER,
          group: CURRENT_USER,
          size: 4096,
          content: null,
        };
        selectFileInMatrix(name);
        appendTerm(`Created directory '${name}/' with mode ${modeToOctal(mode)} (from 0777 & ~${state.umask.toString(8).padStart(4, "0")})`, "muted");
        break;
      }
      case "stat": {
        if (!args[0]) {
          appendTerm("stat: missing operand", "err");
          break;
        }
        const name = args[0].replace(/\/$/, "");
        const f = state.files[name];
        if (!f) {
          appendTerm(`stat: cannot stat '${name}': No such file or directory`, "err");
          break;
        }
        appendTerm(
          `  File: ${name}\n  Size: ${f.size}\tType: ${f.type === "d" ? "directory" : "regular file"}\nAccess: (${modeToOctal(f.mode)}/${modeToSymbolic(f.type, f.mode)})  Uid: (${f.owner})  Gid: (${f.group})`
        );
        break;
      }
      case "cat": {
        if (!args[0]) {
          appendTerm("cat: missing file operand", "err");
          break;
        }
        const name = args[0].replace(/\/$/, "");
        const f = state.files[name];
        if (!f) {
          appendTerm(`cat: ${name}: No such file or directory`, "err");
          break;
        }
        if (f.type === "d") {
          appendTerm(`cat: ${name}: Is a directory`, "err");
          break;
        }
        if (!canRead(f)) {
          appendTerm(`cat: ${name}: Permission denied (no read permission for ${CURRENT_USER})`, "err");
          break;
        }
        appendTerm(f.content || "(empty file)");
        break;
      }
      default: {
        if (cmd.startsWith("./")) {
          const target = cmd.slice(2);
          const f = state.files[target];
          if (!f) {
            appendTerm(`bash: ${cmd}: No such file or directory`, "err");
            break;
          }
          if (f.type === "d") {
            appendTerm(`bash: ${cmd}: Is a directory`, "err");
            break;
          }
          if (!canExec(f)) {
            appendTerm(`bash: ${cmd}: Permission denied (hint: chmod +x ${target})`, "err");
            break;
          }
          if (target === "deploy.sh") {
            appendTerm("Deploying application...\n[OK] Deployment complete!", "info");
          } else {
            appendTerm(`[Executed ${target} as ${f.mode & 0o4000 ? f.owner + " (SUID)" : CURRENT_USER}]`, "info");
          }
        } else {
          appendTerm(`bash: ${cmd}: command not found (type 'help' for supported commands)`, "err");
        }
      }
    }
  }

  // Challenges UI
  function renderChallenges() {
    const doneSet = new Set(state.completedChallenges);
    const total = CHALLENGES.length;
    el.challengeBadge.textContent = `${doneSet.size}/${total}`;
    el.progressText.textContent = `${doneSet.size} of ${total} completed`;

    el.challengesGrid.innerHTML = "";
    CHALLENGES.forEach((ch, idx) => {
      const isDone = doneSet.has(ch.id);
      const card = document.createElement("article");
      card.className = `challenge-card${isDone ? " completed" : ""}`;

      card.innerHTML = `
        <div>
          <div class="challenge-card-top">
            <span class="challenge-tag">${idx + 1}. ${ch.level}</span>
            <span class="status-pill${isDone ? " done" : ""}">${isDone ? "Completed" : "Pending"}</span>
          </div>
          <h3>${ch.title}</h3>
          <p>${ch.desc}</p>
        </div>
        <div>
          <button class="btn ${isDone ? "btn-ghost" : "btn-primary"} btn-sm start-challenge-btn">
            ${isDone ? "Practice Again" : "Start Challenge"}
          </button>
        </div>
      `;

      card.querySelector(".start-challenge-btn").addEventListener("click", () => {
        startChallenge(ch.id);
      });
      el.challengesGrid.appendChild(card);
    });
  }

  function startChallenge(id) {
    const ch = CHALLENGES.find((c) => c.id === id);
    if (!ch) return;
    state.activeChallengeId = id;
    el.bannerLevel.textContent = ch.level;
    el.bannerTitle.textContent = ch.title;
    el.bannerDesc.textContent = ch.desc;
    el.bannerFeedback.className = "challenge-feedback hidden";
    el.bannerFeedback.textContent = "";
    el.banner.classList.remove("hidden");
    switchTab("lab");
    el.termInput.focus();
  }

  function switchTab(name) {
    el.tabButtons.forEach((btn) => {
      const active = btn.id === `tab-${name}`;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    el.tabPanels.forEach((panel) => {
      panel.classList.toggle("active", panel.id === `panel-${name}`);
    });
  }

  function resetSandbox() {
    state.files = INITIAL_FILES();
    state.umask = 0o022;
    state.selectedFile = "deploy.sh";
    state.matrixType = "-";
    state.matrixMode = state.files["deploy.sh"].mode;
    el.termOutput.innerHTML = "";
    appendTerm("Linux File Permission Sandbox initialized. Type 'help' to see commands.", "info");
    renderFs();
    renderMatrix();
  }

  // Event Listeners
  el.tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab(btn.id.replace("tab-", ""));
    });
  });

  document.querySelectorAll(".perm-table input[type=checkbox], .special-toggles input[type=checkbox]").forEach((box) => {
    box.addEventListener("change", () => {
      const scope = box.dataset.scope;
      const bit = Number(box.dataset.bit);
      const shift = scope === "s" ? 9 : scope === "u" ? 6 : scope === "g" ? 3 : 0;
      const mask = bit << shift;
      if (box.checked) {
        state.matrixMode |= mask;
      } else {
        state.matrixMode &= ~mask;
      }
      renderMatrix();
    });
  });

  el.typeFileBtn.addEventListener("click", () => {
    state.matrixType = "-";
    renderMatrix();
  });

  el.typeDirBtn.addEventListener("click", () => {
    state.matrixType = "d";
    renderMatrix();
  });

  el.octalInput.addEventListener("input", () => {
    const val = el.octalInput.value.trim();
    if (/^[0-7]{3,4}$/.test(val)) {
      state.matrixMode = parseInt(val, 8);
      renderMatrix();
    }
  });

  el.targetSelect.addEventListener("change", () => {
    selectFileInMatrix(el.targetSelect.value);
  });

  el.applyToFsBtn.addEventListener("click", () => {
    const f = state.files[state.selectedFile];
    if (!f) return;
    f.mode = state.matrixMode;
    renderFs();
    appendTerm(
      `[Matrix] Applied ${modeToOctal(f.mode)} (${modeToSymbolic(f.type, f.mode)}) to ${state.selectedFile}`,
      "muted"
    );
  });

  el.copyChmodBtn.addEventListener("click", async () => {
    const text = el.chmodCmdOutput.textContent;
    try {
      await navigator.clipboard.writeText(text);
      el.copyChmodBtn.textContent = "Copied!";
      setTimeout(() => (el.copyChmodBtn.textContent = "Copy"), 1200);
    } catch {
      el.copyChmodBtn.textContent = "Done";
    }
  });

  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.matrixMode = parseInt(btn.dataset.mode, 8);
      state.matrixType = btn.dataset.type;
      renderMatrix();
    });
  });

  el.termForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = el.termInput.value;
    el.termInput.value = "";
    runCommand(val);
  });

  el.termInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (state.historyIdx > 0) {
        state.historyIdx--;
        el.termInput.value = state.history[state.historyIdx] || "";
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (state.historyIdx < state.history.length - 1) {
        state.historyIdx++;
        el.termInput.value = state.history[state.historyIdx] || "";
      } else {
        state.historyIdx = state.history.length;
        el.termInput.value = "";
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      const val = el.termInput.value;
      const tokens = val.split(/\s+/);
      const last = tokens[tokens.length - 1] || "";
      if (tokens.length > 1 && last) {
        const match = Object.keys(state.files).find((n) => n.startsWith(last));
        if (match) {
          tokens[tokens.length - 1] = match;
          el.termInput.value = tokens.join(" ");
        }
      }
    }
  });

  document.querySelectorAll(".cmd-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      runCommand(chip.dataset.cmd);
      el.termInput.focus();
    });
  });

  el.clearTermBtn.addEventListener("click", () => {
    el.termOutput.innerHTML = "";
  });

  el.resetAllBtn.addEventListener("click", () => {
    state.completedChallenges = [];
    saveCompleted();
    el.banner.classList.add("hidden");
    state.activeChallengeId = null;
    resetSandbox();
    renderChallenges();
  });

  el.bannerHintBtn.addEventListener("click", () => {
    const ch = CHALLENGES.find((c) => c.id === state.activeChallengeId);
    if (!ch) return;
    el.bannerFeedback.textContent = `Hint: ${ch.hint}`;
    el.bannerFeedback.className = "challenge-feedback hint";
  });

  el.bannerCheckBtn.addEventListener("click", () => {
    const ch = CHALLENGES.find((c) => c.id === state.activeChallengeId);
    if (!ch) return;
    if (ch.verify(state)) {
      if (!state.completedChallenges.includes(ch.id)) {
        state.completedChallenges.push(ch.id);
        saveCompleted();
        renderChallenges();
      }
      el.bannerFeedback.textContent = "Passed! Great job — your permission setup matches the goal.";
      el.bannerFeedback.className = "challenge-feedback success";
    } else {
      el.bannerFeedback.textContent = "Not quite yet. Check ls -l in the terminal or click 'Show Hint'.";
      el.bannerFeedback.className = "challenge-feedback error";
    }
  });

  el.bannerCloseBtn.addEventListener("click", () => {
    el.banner.classList.add("hidden");
    state.activeChallengeId = null;
  });

  // Init
  resetSandbox();
  renderChallenges();
})();
