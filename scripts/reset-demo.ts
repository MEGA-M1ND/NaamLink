import { DemoService } from "../src/domain/service";

const demoService = new DemoService();
await demoService.dispatch(undefined, { action: "reset" });
console.log("NaamLink synthetic seed state validated. Use the in-app Reset demo button to reset a running server.");
