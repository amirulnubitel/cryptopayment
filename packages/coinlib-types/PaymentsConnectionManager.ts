import { BaseConfig } from "./types.js";

export interface PaymentsConnectionManager<
	Connection, // connection type
	Config extends BaseConfig // config for the connection and url
> {
	connections: { [url: string]: Connection };
	getConnection(x: any): Connection;
	getConnectionUrl(c: Config): string | string[] | null;
	setConnection(c: Config, t: Connection): void;
}
