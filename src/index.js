// require("dotenv").config({ path: "/" });
import dotenv from "dotenv";
import connectDB from "./db/index.js";
import { app } from "./app.js";

dotenv.config({ path: "./env" });

connectDB()
  .then(() => {
    app.on("error", (error) => {
      console.log("Error", error);
    });
    app.listen(process.env.PORT || 8000, () => {
      console.log(`SERVER IS RUNNING AT ${process.env.PORT} PROT`);
    });
  })
  .catch((error) => {
    console.log("MONGODB CONNECTION ERROR :", error);
  });

// import mongoose from "mongoose";
// import { DB_NAME } from "./constants";
// import express from "express";

// const app = express();

// (async () => {
//   try {
//     await mongoose.connect(`${process.env.MONGODB_URI}/${DB_NAME}`);
//     app.on("error", (error) => {
//       console.log("ERROR :", error);
//       throw error;
//     });
//     app.listen(process.env.PORT, () => {
//       console.log(`App is listening on PORT : ${process.env.PORT}`);
//     });
//   } catch (error) {
//     console.log("DB CONNECT ERROR", error);
//   }
// })();
