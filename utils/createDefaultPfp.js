const fs = require("fs");
const path = require("path");

const dest = path.join(__dirname, "../public/img/DefaultPicture.png");
if (!fs.existsSync(path.dirname(dest))) fs.mkdirSync(path.dirname(dest), { recursive: true });

if (!fs.existsSync(dest)) {
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAACXBIWXMAAAsTAAALEwEAmpwYAAAB" +
    "6klEQVR4nO2av0oDQRDGf0ER/4CKioiKjYWFd+89gKWFhYWFhYWFd+89gKWFhYWFhYWFd+89" +
    "gKWFhYWFhYWFd+89gKWFhYWFhYWFd+89gKWFhYWFhYWFd+89gKWFhYWFhYWFd+89gKWFhYWF" +
    "hYWFd+89gKWFhYWFhYWFd+89gKWFhYWFhYWFd+89gKWFhYWFhYWFd+89gKWFhYWFhYWFd+89" +
    "gKWFhYWFhYWFd+89gMUAAAAASUVORK5CYII=",
    "base64"
  );
  fs.writeFileSync(dest, png);
  console.log("DefaultPicture.png written to", dest);
} else {
  console.log("DefaultPicture.png already exists.");
}
