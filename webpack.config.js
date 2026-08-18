const Path = require("path");

module.exports = {
  entry: "./src/client/client.tsx",
  mode: "development",
  output: {
    filename: "client.js",
    path: Path.resolve(__dirname, "dist"),
  },
  resolve: {
    extensions: [".ts", ".tsx", ".js", ".jsx"],
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: "ts-loader",
        exclude: /node_modules/,
      },
    ],
  },
};
