// Test ESM import
import { readFileSync } from "fs";
import { resolve } from "path";

console.log("ESM works!");
console.log("Current directory:", resolve("."));

// Read package.json using fs
const pkg = JSON.parse(readFileSync("./package.json", "utf8"));
console.log("Package name:", pkg.name);
console.log("Package type:", pkg.type);
console.log("ESM entry:", pkg.exports["."].import.default);
console.log("CJS entry:", pkg.exports["."].require.default);
