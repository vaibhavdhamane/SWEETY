import app from "./app.js";
const port = Number(process.env.PORT || 3000);
const host = process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1";

app.listen(port, host, () => console.log(`SWEETY API listening on port ${port}`));
