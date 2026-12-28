// Optional. Some networks (often mobile data) refuse a direct connection between two players.
// The game can then pass through a TURN server, but only when the direct way fails. Two ways to have one:
window.AURA_NET = window.AURA_NET || {
  // 1. Metered's free Open Relay, with no account. Using it means agreeing to its terms:
  //    https://www.metered.ca/tools/openrelay/terms-and-conditions
  openRelay: false,
  // 2. Your own provider. Paste the lines it shows you between the brackets, for example:
  //    { urls: 'turns:your-server:443?transport=tcp', username: '...', credential: '...' },
  //    Anyone who opens the page can read what is written here.
  turn: [
  ],
};
