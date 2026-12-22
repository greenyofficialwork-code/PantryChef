// Finds every text the interface passes to t("…"), so translations can be checked against it.
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

export function uiTexts(root) {
  const found = new Set();
  const read = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) found.add(n.text);
    else if (ts.isConditionalExpression(n)) [n.whenTrue, n.whenFalse].forEach(read);
    else if (ts.isParenthesizedExpression(n)) read(n.expression);
  };
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, e.name);
      // The admin area is in English only.
      if (e.isDirectory()) { if (e.name !== "admin") walk(file); continue; }
      if (!/\.tsx?$/.test(e.name)) continue;
      const visit = (n) => {
        const fn = ts.isCallExpression(n) && n.arguments.length ? n.expression.getText() : "";
        if (fn === "t" || (fn === "L" && file.endsWith("execute.ts"))) read(n.arguments[0]);
        ts.forEachChild(n, visit);
      };
      visit(ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true));
    }
  };
  walk(path.join(root, "src"));
  return [...found];
}
