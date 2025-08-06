#!/usr/bin/env node

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Get all dependencies from package.json
const packageJson = JSON.parse(fs.readFileSync("./package.json", "utf8"));
const dependencies = packageJson.dependencies || {};
const devDependencies = packageJson.devDependencies || {};

function getAllFiles(dirPath, arrayOfFiles = []) {
	const files = fs.readdirSync(dirPath);

	files.forEach((file) => {
		if (fs.statSync(dirPath + "/" + file).isDirectory()) {
			arrayOfFiles = getAllFiles(dirPath + "/" + file, arrayOfFiles);
		} else if (file.endsWith(".ts") || file.endsWith(".js")) {
			arrayOfFiles.push(path.join(dirPath, file));
		}
	});

	return arrayOfFiles;
}

function extractImports(content) {
	const imports = new Set();

	// Match import statements (ES6)
	const importRegex = /import\s+(?:[^'"]*\s+from\s+)?['"]([^'"]+)['"]/g;
	// Match require statements (CommonJS)
	const requireRegex = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

	let match;

	// Extract ES6 imports
	while ((match = importRegex.exec(content)) !== null) {
		const importPath = match[1];
		if (!importPath.startsWith(".") && !importPath.startsWith("/")) {
			const packageName = importPath.startsWith("@") ? importPath.split("/").slice(0, 2).join("/") : importPath.split("/")[0];
			imports.add(packageName);
		}
	}

	// Extract CommonJS requires
	while ((match = requireRegex.exec(content)) !== null) {
		const importPath = match[1];
		if (!importPath.startsWith(".") && !importPath.startsWith("/")) {
			const packageName = importPath.startsWith("@") ? importPath.split("/").slice(0, 2).join("/") : importPath.split("/")[0];
			imports.add(packageName);
		}
	}

	return imports;
}

const packagesDir = "./packages";
const allFiles = getAllFiles(packagesDir);
const usedDependencies = new Set();

console.log(`Analyzing ${allFiles.length} files in packages directory...`);

allFiles.forEach((file) => {
	try {
		const content = fs.readFileSync(file, "utf8");
		const imports = extractImports(content);
		imports.forEach((dep) => usedDependencies.add(dep));
	} catch (err) {
		console.warn(`Warning: Could not read file ${file}: ${err.message}`);
	}
});

// Separate analysis for runtime dependencies vs dev dependencies
const unusedRuntimeDeps = [];
const usedRuntimeDeps = [];
const unusedDevDeps = [];
const usedDevDeps = [];

Object.keys(dependencies).forEach((dep) => {
	if (usedDependencies.has(dep)) {
		usedRuntimeDeps.push(dep);
	} else {
		unusedRuntimeDeps.push(dep);
	}
});

Object.keys(devDependencies).forEach((dep) => {
	if (usedDependencies.has(dep)) {
		usedDevDeps.push(dep);
	} else {
		unusedDevDeps.push(dep);
	}
});

// Known development-only packages that shouldn't be flagged as unused
const developmentOnlyPackages = new Set([
	"typescript",
	"ts-node",
	"ts-jest",
	"jest",
	"eslint",
	"@typescript-eslint/parser",
	"@typescript-eslint/eslint-plugin",
	"@eslint/js",
	"rimraf",
	"npm",
	"i",
	"@types/node",
	"@types/jest",
	"@types/lodash",
	"@types/bchaddrjs",
	"@types/bs58",
	"@types/elliptic",
	"@types/node-fetch",
	"@types/promise-retry",
	"@types/qs",
	"@types/ws",
]);

const actuallyUnusedDevDeps = unusedDevDeps.filter((dep) => !developmentOnlyPackages.has(dep));

console.log("\n=== DEPENDENCY ANALYSIS RESULTS ===\n");

console.log(`✅ USED RUNTIME DEPENDENCIES (${usedRuntimeDeps.length}):`);
usedRuntimeDeps.sort().forEach((dep) => {
	console.log(`  - ${dep}`);
});

console.log(`\n❌ UNUSED RUNTIME DEPENDENCIES (${unusedRuntimeDeps.length}):`);
unusedRuntimeDeps.sort().forEach((dep) => {
	console.log(`  - ${dep}`);
});

if (actuallyUnusedDevDeps.length > 0) {
	console.log(`\n❌ UNUSED DEV DEPENDENCIES (${actuallyUnusedDevDeps.length}):`);
	actuallyUnusedDevDeps.sort().forEach((dep) => {
		console.log(`  - ${dep}`);
	});
}

console.log(`\n📊 SUMMARY:`);
console.log(`  Total runtime dependencies: ${Object.keys(dependencies).length}`);
console.log(`  Used runtime dependencies: ${usedRuntimeDeps.length}`);
console.log(`  Unused runtime dependencies: ${unusedRuntimeDeps.length}`);
console.log(`  Total dev dependencies: ${Object.keys(devDependencies).length}`);
console.log(`  Unused dev dependencies (excluding build tools): ${actuallyUnusedDevDeps.length}`);

// Generate removal commands
const allUnused = [...unusedRuntimeDeps, ...actuallyUnusedDevDeps];
if (allUnused.length > 0) {
	console.log(`\n🔧 TO REMOVE UNUSED DEPENDENCIES, RUN:`);
	if (unusedRuntimeDeps.length > 0) {
		console.log(`npm uninstall ${unusedRuntimeDeps.join(" ")}`);
	}
	if (actuallyUnusedDevDeps.length > 0) {
		console.log(`npm uninstall --save-dev ${actuallyUnusedDevDeps.join(" ")}`);
	}
}

// Save results to file
const results = {
	analysis: {
		totalRuntimeDependencies: Object.keys(dependencies).length,
		usedRuntimeDependencies: usedRuntimeDeps.sort(),
		unusedRuntimeDependencies: unusedRuntimeDeps.sort(),
		totalDevDependencies: Object.keys(devDependencies).length,
		unusedDevDependencies: actuallyUnusedDevDeps.sort(),
	},
	analysisDate: new Date().toISOString(),
};

fs.writeFileSync("./dependency-analysis.json", JSON.stringify(results, null, 2));
console.log(`\n📄 Detailed results saved to: dependency-analysis.json`);
