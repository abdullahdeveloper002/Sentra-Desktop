// A short "done" for when there is nothing more to say.
const ACK = ["Right away.", "On it.", "Done.", "Certainly.", "Consider it done."];

module.exports = () => ACK[Math.floor(Math.random() * ACK.length)];
