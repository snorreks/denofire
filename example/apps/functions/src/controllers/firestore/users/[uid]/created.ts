import { onCreated } from "denofire";
import type { UserData } from "@shared/types";

export default onCreated<UserData>(({ data }) => {
  console.log(`User ${data.email} created`);
});
