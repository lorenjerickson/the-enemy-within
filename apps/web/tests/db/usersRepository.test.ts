import { usersContract } from "@tew/services/contracts/users";
import { sqliteUsers } from "@/lib/db/usersRepository";

usersContract("SQLite users", () => sqliteUsers);
