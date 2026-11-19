import jwt from "jsonwebtoken";


const protect = (req, res, next) => {
  
  const header = req.headers.authorization;


  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Not logged in",
    });
  }

  
  const token = header.split(" ")[1];

  try {

    const decoded = jwt.verify(token, process.env.JWT_SECRET);


    req.userId = decoded.id;

    
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

export default protect;