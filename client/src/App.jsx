import { useState } from "react";
import Login from "./Login";
import Signup from "./Signup";
import Ask from "./Ask";

function App() {
  const [loggedIn, setLoggedIn] = useState(!!localStorage.getItem("token"));
  const [showSignup, setShowSignup] = useState(false);

  if (loggedIn) {
    return <Ask onLogout={() => setLoggedIn(false)} />;
  }

  if (showSignup) {
    return <Signup onGoToLogin={() => setShowSignup(false)} />;
  }

  return (
    <Login
      onLogin={() => setLoggedIn(true)}
      onGoToSignup={() => setShowSignup(true)}
    />
  );
}

export default App;