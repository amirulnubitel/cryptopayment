#!/usr/bin/env node

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "fs";
import path from "path";

function getAllJsFiles(dir) {
	const files = [];

	function walk(currentDir) {
		const entries = readdirSync(currentDir, { withFileTypes: true });

		for (const entry of entries) {
			const fullPath = path.join(currentDir, entry.name);

			if (entry.isDirectory()) {
				walk(fullPath);
			} else if (entry.isFile() && entry.name.endsWith(".js")) {
				files.push(fullPath);
			}
		}
	}

	walk(dir);
	return files;
}

function fixImports() {
	try {
		// Find all .js files in dist directory
		const jsFiles = getAllJsFiles("dist");

		for (const filePath of jsFiles) {
			let content = readFileSync(filePath, "utf8");
			let changed = false;

			// Fix JSON imports specifically
			content = content.replace(/from\s+["']([^"']*\.json)["']/g, (match, importPath) => {
				changed = true;
				console.log(`Fixing JSON import: ${importPath}`);
				return match + ' with { type: "json" }';
			});

			// Replace relative imports without extensions
			content = content.replace(/(from\s+["'](\.[^"']*?)(?<!\.js)(?<!\.json)["'])/g, (match, fullMatch, importPath) => {
				const currentDir = path.dirname(filePath);
				const resolvedPath = path.resolve(currentDir, importPath);

				// Check if it's a file import (add .js)
				const jsPath = resolvedPath + ".js";
				const indexPath = path.join(resolvedPath, "index.js");

				if (existsSync(jsPath)) {
					// It's a JS file, add .js extension
					changed = true;
					return fullMatch.replace(importPath, importPath + ".js");
				} else if (existsSync(indexPath)) {
					// It's a directory with index.js, add /index.js
					changed = true;
					return fullMatch.replace(importPath, importPath + "/index.js");
				}

				return fullMatch;
			});

			// Replace export * from statements
			content = content.replace(/(export\s+\*\s+from\s+["'](\.[^"']*?)(?<!\.js)(?<!\.json)["'])/g, (match, fullMatch, importPath) => {
				const currentDir = path.dirname(filePath);
				const resolvedPath = path.resolve(currentDir, importPath);

				// Check if it's a file import (add .js)
				const jsPath = resolvedPath + ".js";
				const indexPath = path.join(resolvedPath, "index.js");

				if (existsSync(jsPath)) {
					// It's a JS file, add .js extension
					changed = true;
					return fullMatch.replace(importPath, importPath + ".js");
				} else if (existsSync(indexPath)) {
					// It's a directory with index.js, add /index.js
					changed = true;
					return fullMatch.replace(importPath, importPath + "/index.js");
				}

				return fullMatch;
			});

			writeFileSync(filePath, content, "utf8");
			if (changed) {
				console.log(`Fixed imports in: ${filePath}`);
			}
		}

		console.log("Import fixing completed!");
	} catch (error) {
		console.error("Error fixing imports:", error);
		process.exit(1);
	}
}

fixImports();
