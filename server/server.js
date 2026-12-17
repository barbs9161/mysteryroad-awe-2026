import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket, WebSocketServer } from "ws";

const port = 3001;
const dataDirectory = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "public",
  "data",
);
const resources = {
  "/api/case": "case.json",
  "/api/evidence": "evidence.json",
  "/api/people": "people.json",
  "/api/locations": "locations.json",
  "/api/timeline": "timeline.json",
};
const arrayResources = new Set([
  "/api/evidence",
  "/api/people",
  "/api/locations",
  "/api/timeline",
]);

function getDelay(requestUrl) {
  const requestedDelay = Number(requestUrl.searchParams.get("delay") ?? "0");
  if (!Number.isFinite(requestedDelay) || requestedDelay < 0) {
    return 0;
  }

  return Math.min(requestedDelay, 10000);
}

function wait(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Access-Control-Allow-Origin": "http://localhost:5173",
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(payload));
}

const server = createServer(async (request, response) => {
  const requestUrl = new URL(
    request.url ?? "/",
    `http://${request.headers.host ?? "localhost"}`,
  );

  if (request.method !== "GET") {
    sendJson(response, 405, { error: "Only GET requests are supported." });
    return;
  }

  const fileName = resources[requestUrl.pathname];
  if (!fileName) {
    sendJson(response, 404, { error: "Resource not found." });
    return;
  }

  await wait(getDelay(requestUrl));

  if (requestUrl.searchParams.get("error") === "1") {
    sendJson(response, 500, {
      error: "Simulated server error for Exercise 6 testing.",
    });
    return;
  }

  if (
    requestUrl.searchParams.get("empty") === "1" &&
    arrayResources.has(requestUrl.pathname)
  ) {
    sendJson(response, 200, []);
    return;
  }

  try {
    const fileContents = await readFile(join(dataDirectory, fileName), "utf8");
    sendJson(response, 200, JSON.parse(fileContents));
  } catch (error) {
    console.error(`Could not serve ${fileName}:`, error);
    sendJson(response, 500, { error: "The resource could not be loaded." });
  }
});

const connectedClients = new Map();

function createDisplayName() {
  let name;
  do {
    name = `Investigator-${Math.floor(100 + Math.random() * 900)}`;
  } while ([...connectedClients.values()].includes(name));
  return name;
}

const webSocketServer = new WebSocketServer({ server });

function isClientMessage(value) {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value) ||
    !("type" in value)
  ) {
    return false;
  }
  if (value.type === "request-state") {
    return true;
  }
  if (value.type === "toggle-bookmark") {
    return (
      typeof value.evidenceId === "string" && value.evidenceId.trim().length > 0
    );
  }

  return false;
}

function sendServerMessage(socket, message) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

function broadcastConnectedNames() {
  const names = [...connectedClients.values()];
  for (const client of webSocketServer.clients) {
    sendServerMessage(client, {
      type: "presence-updated",
      names,
    });
  }
}

webSocketServer.on("connection", (socket) => {
  const displayName = createDisplayName();
  connectedClients.set(socket, displayName);
  console.log(`${displayName} connected`);

  sendServerMessage(socket, {
    type: "welcome",
    name: displayName,
  });
  broadcastConnectedNames();

  console.log("WebSocket client connected");

  socket.on("message", (rawMessage) => {
    let message;

    try {
      message = JSON.parse(rawMessage.toString());
    } catch (error) {
      console.error("Invalid JSON from client:", error);
      socket.close(1003, "Expected JSON");
      return;
    }

    if (!isClientMessage(message)) {
      console.error("Invalid client message:", message);
      socket.close(1008, "Invalid client message");
      return;
    }

    switch (message.type) {
      case "request-state":
        sendServerMessage(socket, {
          type: "workspace-state",
          bookmarks: [],
        });
        break;
      case "toggle-bookmark":
        console.log("Valid bookmark request:", message.evidenceId);
        break;
    }
  });

  socket.on("close", () => {
    connectedClients.delete(socket);
    console.log(`${displayName} disconnected`);
    broadcastConnectedNames();
  });

  socket.on("error", (error) => {
    console.error("WebSocket error:", error);
  });
});

server.listen(port, () => {
  console.log(`Investigation API listening at http://localhost:${port}`);
});
