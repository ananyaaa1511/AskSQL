import { useState } from "react";

function Login({ onLogin, onGoToSignup, notice }) {
  // These remember what the user types
const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
const [message, setMessage] = useState("");

  // Runs when the button is clicked
    // Runs when the button is clicked
  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");

    try {
      // Send email and password to the backend
      const response = await fetch("http://localhost:5000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      // Wrong password, too many tries, etc.
      if (!data.success) {
        setMessage(data.message);
        return;
      }

      // Keep the token so later requests can use it
      localStorage.setItem("token", data.token);
      onLogin()
      setMessage("Login successful, welcome " + data.user.name);
    } catch (error) {
      setMessage(`cannot reach the server: ${error}`);
    }
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <form
        onSubmit={handleSubmit}
        className="bg-white p-8 rounded shadow w-80"
      >
        <h1 className="text-2xl font-bold mb-6 text-center">AskSQL</h1>

        {/* e.g. "Your session has expired", shown until a new message replaces it */}
        {notice && !message && (
          <p className="mb-4 text-sm text-center text-red-600">{notice}</p>
        )}

        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full border p-2 rounded mb-4"
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full border p-2 rounded mb-4"
        />
        {message && <p className="mb-4 text-sm text-center">{message}</p>}
        <button
          type="submit"
          className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700"
        >
          Log in
           </button>
                  <p className="mt-4 text-sm text-center">
          No account?{" "}
          <button type="button" onClick={onGoToSignup} className="text-blue-600 underline">
            Sign up
          </button>
        </p>
       
      </form>
    </div>
  );
}

export default Login;