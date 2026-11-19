import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import queryRoutes from "./routes/queryRoutes.js";
import helmet from "helmet";
import "dotenv/config";
const app=express()
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json())
app.use("/api/auth", authRoutes);
app.use("/api/query", queryRoutes);
app.get("/api/health",(req,res)=>{
    res.json({
        success:true,
        message:"backend running"
    })
})
const PORT=process.env.PORT|| 5000
const startserver=async()=>{
    await connectDB();
    app.listen(PORT,()=>{
        console.log(`server running ${PORT}`)
    })
}
startserver()