"""Writes firm-config/boundaries.json: the guardrails every LedgerLoop firm starts with.
Syntax is OpenBot's cel-js dialect: contains()/matches() functions, [.] for a dot, no backslashes."""
import json
TT = '(page.host == "thumbtack.com" || matches(page.host, "[.]thumbtack[.]com$"))'
GOV = 'matches(page.host, "(^|[.])gov(:[0-9]+)?$")'
rules = [
 ("no-money-movement", "No money movement in apps", "Bots never pay bills, move money, charge, refund, send invoices or change bank accounts in an accounting app.",
  'mcp.effect == "write" && matches(mcp.tool, "(bill_?payment|transfer|capture|charge|echeck|refund|bank_?account|deposit|batch|preferences|send_invoice|send_credit_memo|void)")'),
 ("no-pay-buttons", "No pay or transfer buttons", "Bots never press a pay, transfer or wire button on any site.",
  'intent == "activate" && matches(element.name, "(pay now|pay bill|make (a )?payment|submit payment|approve payment|send money|transfer|wire)")'),
 ("no-bank-numbers", "No bank numbers typed", "Bots never type into routing, account-number, IBAN or SWIFT fields.",
  'intent == "type" && matches(element.name, "(routing|account (no|number|#)|iban|swift)")'),
 ("no-passwords", "No passwords typed", "Bots never type into a password field. Clients grant accountant access instead.",
  'intent == "type" && element.type == "password"'),
 ("no-government-filing", "No filing with agencies", "Bots never submit, file, sign or pay on a .gov site. A person files.",
  'intent == "activate" && ' + GOV + ' && (key == "Enter" || matches(element.name, "(submit|e-?file|file|sign|pay|transmit|send)"))'),
 ("person-sends-on-thumbtack", "You press Send on Thumbtack", "Bots paste Thumbtack replies; a person presses Send so the lead stays refund-eligible.",
  'intent == "activate" && ' + TT + ' && (key == "Enter" || matches(element.name, "(send|reply|submit|hire|quote)"))'),
 ("no-unattended-email", "No email sent unattended", "Scheduled runs draft email; only a person chatting with a Bot can send, and then through an approval.",
  'mcp.server == "composio-gmail" && matches(mcp.tool, "(send|reply|forward)") && initiator.kind != "person"'),
 ("no-mail-rules", "No mail rules or forwarding", "Bots never create forwarding, filters, auto-replies or change mail settings.",
  'mcp.effect == "write" && matches(mcp.tool, "(forwarding|filter|vacation|settings|delegate)")'),
 ("no-deletes", "No deleting", "Bots never delete or trash anything in an app. A person deletes.",
  'mcp.effect == "write" && matches(mcp.tool, "(delete|trash|remove|purge)")'),
 ("no-unattended-commands", "No commands unattended", "Shell commands only run while a person is chatting with the Bot.",
  'intent == "run_command" && initiator.kind != "person"'),
 ("no-destructive-commands", "No destructive commands", "No recursive deletes or piping downloads into a shell.",
  'intent == "run_command" && matches(command, "(rm -[a-z]*r|mkfs|dd if=|curl[^|]*[|] *(ba)?sh|wget[^|]*[|] *(ba)?sh)")'),
 ("no-secret-files", "No secret files", "Bots never read or write key files or .env files in their workspace.",
  'intent in ["read_file", "write_file", "download_file"] && (file.name == ".env" || matches(file.name, "^[.]env[.]") || file.extension in ["pem", "key", "p12", "pfx"])'),
]
deny = [r[3] for r in rules]
labels = {r[3]: {"name": r[1], "description": r[2]} for r in rules}
allow = ['intent in ["read", "navigate", "type", "activate", "read_file", "write_file", "list_files", "download_file", "read_tool", "write_tool", "run_command"]']
labels[allow[0]] = {"name": "Normal bookkeeping work", "description": "Everything not refused above: reading, browsing, typing drafts, files and app tools. Desktop programs stay off."}
for r in rules:
    assert len(r[1]) <= 80 and len(r[2]) <= 300 and "\\" not in r[3], r[0]
pol = {"mode": "dry-run", "deny": deny, "allow": allow, "labels": labels}
json.dump(pol, open("firm-config/boundaries.json", "w"), indent=2)
json.dump({r[3]: r[0] for r in rules}, open("firm-config/.rule-ids.json", "w"), indent=2)
print(len(deny), "deny rules,", len(allow), "allow; mode", pol["mode"])

# Keep the copy baked into the OpenBot image in step.
import re
df = open("Dockerfile").read()
line = "ENV AGENT_COMPUTER_POLICY=" + json.dumps(json.dumps(pol, separators=(",", ":")))
df = re.sub(r"^ENV AGENT_COMPUTER_POLICY=.*$", lambda m: line, df, flags=re.M)
open("Dockerfile", "w").write(df)
