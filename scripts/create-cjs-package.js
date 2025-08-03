import { writeFileSync, mkdirSync } from "fs";
import { dirname } from "path";

const cjsPackageJson = {
	type: "commonjs",
};

// Ensure the directory exists
const cjsDistPath = "./dist/cjs";
try {
	mkdirSync(cjsDistPath, { recursive: true });
} catch (err) {
	// Directory might already exist
}

// Write the package.json file
writeFileSync(`${cjsDistPath}/package.json`, JSON.stringify(cjsPackageJson, null, 2));
console.log("Created package.json for CommonJS build");
