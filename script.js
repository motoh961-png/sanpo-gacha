const directions = [
  { label: "直進", weight: 40 },
  { label: "右", weight: 25 },
  { label: "左", weight: 25 },
  { label: "引き返す", weight: 10 }
];
const storageKey = "sanpo-gacha-route";
const coordinateDecimals = 4;
const maxRoutePoints = 200;
const maxRouteAgeMs = 7 * 24 * 60 * 60 * 1000;

const result = document.querySelector("#directionResult");
const drawButton = document.querySelector("#drawDirection");
const toggleRouteButton = document.querySelector("#toggleRoute");
const clearRouteButton = document.querySelector("#clearRoute");
const routeStatus = document.querySelector("#routeStatus");
const routeCount = document.querySelector("#routeCount");
const routeList = document.querySelector("#routeList");

let watchId = null;
let route = loadRoute();

function drawDirection() {
  const next = pickDirection();
  result.textContent = next;
  result.classList.remove("is-spinning");
  window.requestAnimationFrame(() => result.classList.add("is-spinning"));
}

function pickDirection() {
  const total = directions.reduce((sum, direction) => sum + direction.weight, 0);
  let roll = Math.random() * total;

  for (const direction of directions) {
    roll -= direction.weight;
    if (roll < 0) {
      return direction.label;
    }
  }

  return directions[0].label;
}

function loadRoute() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(saved)) {
      return [];
    }

    const cutoff = Date.now() - maxRouteAgeMs;
    return saved.filter((point) => {
      return Number.isFinite(point.lat) &&
        Number.isFinite(point.lng) &&
        Number.isFinite(point.time) &&
        point.time >= cutoff;
    }).slice(-maxRoutePoints);
  } catch {
    return [];
  }
}

function saveRoute() {
  route = route.slice(-maxRoutePoints);
  localStorage.setItem(storageKey, JSON.stringify(route));
}

function renderRoute() {
  routeCount.textContent = String(route.length);
  routeList.innerHTML = "";

  route.slice(-20).reverse().forEach((point) => {
    const item = document.createElement("li");
    const time = new Date(point.time).toLocaleTimeString("ja-JP", {
      hour: "2-digit",
      minute: "2-digit"
    });
    item.textContent = `${time} / ${point.lat.toFixed(coordinateDecimals)}, ${point.lng.toFixed(coordinateDecimals)}`;
    routeList.appendChild(item);
  });
}

function startRoute() {
  if (!("geolocation" in navigator)) {
    routeStatus.textContent = "位置情報を使えません";
    return;
  }

  routeStatus.textContent = "確認中";

  watchId = navigator.geolocation.watchPosition(
    (position) => {
      const point = {
        lat: roundCoordinate(position.coords.latitude),
        lng: roundCoordinate(position.coords.longitude),
        time: Date.now()
      };

      const previous = route[route.length - 1];
      if (!previous || distanceMeters(previous, point) >= 15) {
        route.push(point);
        saveRoute();
        renderRoute();
      }

      routeStatus.textContent = "記録中";
    },
    () => {
      stopRoute();
      routeStatus.textContent = "位置情報が許可されていません";
    },
    {
      enableHighAccuracy: false,
      maximumAge: 10000,
      timeout: 12000
    }
  );

  toggleRouteButton.textContent = "記録停止";
  toggleRouteButton.classList.add("is-recording");
}

function stopRoute() {
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }

  toggleRouteButton.textContent = "記録開始";
  toggleRouteButton.classList.remove("is-recording");

  if (route.length === 0) {
    routeStatus.textContent = "記録なし";
  } else {
    routeStatus.textContent = "停止中";
  }
}

function clearRoute() {
  stopRoute();
  route = [];
  localStorage.removeItem(storageKey);
  renderRoute();
  routeStatus.textContent = "記録なし";
}

function roundCoordinate(value) {
  const scale = 10 ** coordinateDecimals;
  return Math.round(value * scale) / scale;
}

function distanceMeters(a, b) {
  const earthRadius = 6371000;
  const toRadians = (value) => value * Math.PI / 180;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * earthRadius * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

drawButton.addEventListener("click", drawDirection);
toggleRouteButton.addEventListener("click", () => {
  if (watchId === null) {
    startRoute();
  } else {
    stopRoute();
  }
});
clearRouteButton.addEventListener("click", clearRoute);

renderRoute();
