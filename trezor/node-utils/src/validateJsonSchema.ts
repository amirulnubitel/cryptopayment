import Ajv from "ajv";

// checks that a config meets the criteria specified by the schema
export const validateJsonSchema = (config: string, schema: string) => {
	const ajv = new Ajv();

	let parsedConfig;
	let parsedSchema;

	try {
		parsedConfig = JSON.parse(config);
	} catch (err) {
		throw Error(`Invalid config JSON format: ${err instanceof Error ? err.message : String(err)}`);
	}

	try {
		parsedSchema = JSON.parse(schema);
	} catch (err) {
		throw Error(`Invalid schema JSON format: ${err instanceof Error ? err.message : String(err)}`);
	}

	const validate = ajv.compile(parsedSchema);
	const isValid = validate(parsedConfig);

	if (!isValid) {
		throw Error(`Config is invalid: ${JSON.stringify(validate.errors)}`);
	}
};
