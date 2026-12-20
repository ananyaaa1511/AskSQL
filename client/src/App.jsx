import { useState, useEffect } from "react";
import Login from "./Login";
import Signup from "./Signup";
import Ask from "./Ask";
import { hasValidToken, SESSION_EXPIRED_EVENT } from "./api";

function App() {
  // Only start logged in if the saved token has not expired
  const [loggedIn, setLoggedIn] = useState(() => {
    if (hasValidToken()) return true;
    localStorage.removeItem("token"); // remove an old, expired token
    return false;
  });
  const [showSignup, setShowSignup] = useState(false);
  const [notice, setNotice] = useState("");

  // When any request gets a 401, go back to the login page
  useEffect(() => {
    function handleExpired() {
      setLoggedIn(false);
      setShowSignup(false);
      setNotice("Your session has expired. Please log in again.");
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired);
  }, []);

  if (loggedIn) {
    return <Ask onLogout={() => setLoggedIn(false)} />;
  }

  if (showSignup) {
    return <Signup onGoToLogin={() => setShowSignup(false)} />;
  }

  return (
    <Login
      notice={notice}
      onLogin={() => {
        setNotice("");
        setLoggedIn(true);
      }}
      onGoToSignup={() => setShowSignup(true)}
    />
  );
}

export default App;
