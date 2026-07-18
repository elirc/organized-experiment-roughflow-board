import jwt from "jsonwebtoken";

const SECRET = process.env.ROUGHFLOW_SECRET ?? "roughflow-local-secret";

type TokenPayload = {
  roomId: string;
  scope: "edit" | "share";
};

export const signToken = (payload: TokenPayload) =>
  jwt.sign(payload, SECRET, { expiresIn: "30d" });

export const verifyToken = (token: string): TokenPayload => {
  const decoded = jwt.verify(token, SECRET);
  if (!decoded || typeof decoded === "string") {
    throw new Error("Invalid token");
  }

  return decoded as TokenPayload;
};
