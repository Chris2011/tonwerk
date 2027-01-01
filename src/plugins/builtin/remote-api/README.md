# Remote control – `tonwerk-bridge`

Programs and AI agents on your computer use Tonwerk: they read the open song, write notes, call in the band, play, and save files –
with the same commands as the buttons, each with undo.

A web page cannot be called by other programs. `tonwerk-bridge` is the small program in between. It brings the whole app along
and needs nothing but [Node.js](https://nodejs.org) 20.11 or newer.

## Start it

```bash
npm install -g https://github.com/Chris2011/tonwerk/releases/latest/download/tonwerk-bridge.tgz
tonwerk-bridge
```

Open <http://localhost:5380> in a browser and keep the tab open: the commands run there. To update, install it again.

The browser keeps your songs per address, so this Tonwerk has a library of its own, apart from the one on a web site. Another port
(`tonwerk-bridge --port 8080`) is another library, too.

## Connect an AI agent (MCP)

```bash
claude mcp add --transport http tonwerk http://localhost:5380/mcp
```

Clients without HTTP start `tonwerk-bridge mcp`, which passes everything on to the running Tonwerk. The page **Remote control**
(`/remote-api`) has these set-ups to copy, and shows what programs did.

## Call it from a program (REST)

```bash
curl http://localhost:5380/api/commands
curl -X POST -H "Content-Type: application/json" -d '{"bpm":120}' http://localhost:5380/api/commands/metronome-ui.setTempo
```

Every command with its parameters, to try out: <http://localhost:5380/api/docs>.

## Who may use it

- Only programs on this computer. Other web pages are refused.
- Tonwerk asks you about every new program. It goes by the name it gives itself, so say yes only to what you started.
- Nothing is sent anywhere: bridge, app and songs stay on your computer.

Sound files (WAV, MP3) cannot be exported by programs yet, only notes.
