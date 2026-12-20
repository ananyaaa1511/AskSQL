import mongoose from "mongoose";

// One entry = one question a user asked
const queryHistorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    question: {
      type: String,
      required: true,
      trim: true,
    },
    // The database the question was asked about.
    // Not required, because entries saved before this field existed don't have it.
    database: {
      type: String,
      trim: true,
    },
    sql: {
      type: String,
      required: true,
    },
    rowCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const QueryHistory = mongoose.model("QueryHistory", queryHistorySchema);

export default QueryHistory;