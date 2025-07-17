// Test CommonJS require
const fs = require("fs");
const path = require("path");

console.log("CommonJS works!");
console.log("Current directory:", path.resolve("."));

// Read and parse package.json
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
console.log("Package name:", pkg.name);
console.log("Package type:", pkg.type);
console.log("ESM entry:", pkg.exports["."].import.default);
console.log("CJS entry:", pkg.exports["."].require.default);
