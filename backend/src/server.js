// Starts the Ora back end. The app itself (routes, sign-in, access rules) is in app.js.
import { app } from './app.js'
import { aiEnabled } from './lib/chatbot.js'

const port = process.env.PORT || 3001

app.listen(port, () => {
  console.log(`Ora back end listening on http://localhost:${port}`)
  console.log(aiEnabled() ? 'Chat box: AI mode (Claude)' : 'Chat box: free mode (add ANTHROPIC_API_KEY to backend/.env for AI)')
})
