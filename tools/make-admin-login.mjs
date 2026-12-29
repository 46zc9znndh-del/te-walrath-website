// Makes the ADMIN_USERS value for Vercel. Run: node tools/make-admin-login.mjs
// Passwords are typed here, scrambled, and never saved or shown.
import crypto from "node:crypto"; import readline from "node:readline";
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true }); let hide = false;
rl._writeToOutput = (s) => { if (!hide || /[\r\n]/.test(s)) rl.output.write(s); };
const ask = (t, h) => new Promise((ok) => { hide = false; rl.output.write(t); hide = h; rl.question("", (a) => { hide = false; if (h) rl.output.write("\n"); ok(a.trim()); }); });
const out = [];
for (;;) {
  const email = await ask("\nEmail (blank to finish): "); if (!email) break;
  const name = await ask("First name: "); let pw = "";
  while (pw.length < 12) { pw = await ask("Password, 12+ characters (hidden): ", true); if (pw.length < 12) console.log("Too short."); }
  const salt = crypto.randomBytes(16); out.push({ email, name, hash: `${salt.toString("hex")}:${crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex")}` });
}
rl.close(); if (out.length) console.log(`\nADMIN_USERS\n${JSON.stringify(out)}\n\nADMIN_SECRET\n${crypto.randomBytes(32).toString("hex")}\n`);
