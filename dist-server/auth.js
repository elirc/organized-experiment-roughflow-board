import jwt from "jsonwebtoken";
const SECRET = process.env.ROUGHFLOW_SECRET ?? "roughflow-local-secret";
export const signToken = (payload) => jwt.sign(payload, SECRET, { expiresIn: "30d" });
export const verifyToken = (token) => {
    const decoded = jwt.verify(token, SECRET);
    if (!decoded || typeof decoded === "string") {
        throw new Error("Invalid token");
    }
    return decoded;
};
