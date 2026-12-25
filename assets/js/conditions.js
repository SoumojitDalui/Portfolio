// Weather codes follow the WMO table in https://open-meteo.com/en/docs
export function weatherKind(code) {
  if (code >= 95) return "storm";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  if (code >= 51) return "rain";
  if (code >= 45) return "fog";
  return code >= 2 ? "cloudy" : "clear";
}

export const NEW_YORK = {
  name: "New York City",
  latitude: 40.7,
  longitude: -74,
  timezone: "America/New_York",
};

export function seasonAt(date, timeZone, latitude = 0) {
  // Use the city's calendar, including during the hours when UTC is a day ahead.
  const month = Number(new Intl.DateTimeFormat("en-US", { timeZone, month: "numeric" }).format(date));
  const index = Math.floor((month % 12) / 3);
  return ["winter", "spring", "summer", "autumn"][(index + (latitude < 0 ? 2 : 0)) % 4];
}

export function weatherEffects(current) {
  const code = current?.weather_code;
  let intensity;
  if ([51, 56].includes(code)) intensity = 0.18;
  else if ([53, 55, 57, 61, 66, 71, 77, 80, 85].includes(code)) intensity = 0.38;
  else if ([63, 73, 81].includes(code)) intensity = 0.68;
  else if (code >= 51) intensity = 1;
  return {
    intensity,
    cloud: Number.isFinite(current?.cloud_cover)
      ? Math.min(1, Math.max(0, current.cloud_cover / 100))
      : undefined,
    // Open-Meteo reports snow depth in metres. Six centimetres fills the rooftops.
    cover: Math.min(1, Math.max(0, (current?.snow_depth ?? 0) / 0.06)),
  };
}

export function sceneTime(date, forecast, fallbackZone) {
  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone: forecast?.timezone ?? fallbackZone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  const [hours, minutes] = clock.split(":").map(Number);
  const hour = hours + minutes / 60;
  let light = hour >= 7 && hour < 17 ? "day" : hour >= 5.5 && hour < 19 ? "twilight" : "night";
  if (forecast) {
    const now = date.getTime() / 1000;
    const solar = forecast.daily;
    const nearHorizon =
      solar &&
      [...(solar.sunrise ?? []), ...(solar.sunset ?? [])].some((time) => time && Math.abs(time - now) < 2700);
    light = nearHorizon ? "twilight" : forecast.current.is_day ? "day" : "night";
  }
  return { clock, light };
}

export function forecastUrl({ latitude, longitude }) {
  const query = new URLSearchParams({
    latitude: latitude.toFixed(1),
    longitude: longitude.toFixed(1),
    current: "temperature_2m,weather_code,is_day,wind_speed_10m,cloud_cover,snow_depth",
    daily: "sunrise,sunset",
    timezone: "auto",
    timeformat: "unixtime",
    forecast_days: "2",
  });
  return "https://api.open-meteo.com/v1/forecast?" + query;
}

async function json(url, signal) {
  const response = await fetch(url, { signal, referrerPolicy: "no-referrer" });
  if (!response.ok) throw Error("Weather service unavailable");
  return response.json();
}

export function connectWeather(render) {
  const $ = (selector) => document.querySelector(selector);
  const form = $("#find-city"),
    results = $("#cities"),
    status = $("#status");
  const local = $("#locate"),
    disconnect = $("#disconnect");
  const lighting = $("#lighting"),
    weather = $("#weather"),
    season = $("#season"),
    newYork = $("#new-york");
  let live,
    source = NEW_YORK,
    request,
    generation = 0;
  const tick = () => {
    const now = new Date();
    const zone = live?.timezone ?? source?.timezone;
    const { clock, light } = sceneTime(now, live, zone);
    const kind = live ? weatherKind(live.current.weather_code) : "clear";
    const localSeason = seasonAt(now, zone, source?.latitude);
    const preview = [lighting, weather, season].some((input) => input.value !== "auto");
    const actualLight = lighting.value === "auto" ? light : lighting.value;
    const actualWeather = weather.value === "auto" ? kind : weather.value;
    const effects =
      weather.value === "auto"
        ? weatherEffects(live?.current)
        : { cover: actualWeather === "snow" ? 0.9 : 0 };
    effects.season = season.value === "auto" ? localSeason : season.value;
    effects.clock = clock;
    const temperature = live ? Math.round(live.current.temperature_2m) + "°C" : "";
    const place = source?.name ?? "Device time";
    const label = source === NEW_YORK ? "NYC" : live ? "Live" : source ? "Offline" : "Device";
    $("#clock").textContent = clock;
    $("#location").textContent = preview ? "Preview" : [label, temperature].filter(Boolean).join(" · ");
    $("#clock-icon use").setAttribute(
      "href",
      "#" + (actualWeather === "clear" ? (actualLight === "night" ? "moon" : "sun") : actualWeather)
    );
    const reading = [place, clock, temperature, live && kind, localSeason].filter(Boolean).join(" · ");
    $("#reading").textContent = reading;
    $("#climate").title = preview
      ? "Preview · " + [actualLight, actualWeather, effects.season].join(" · ")
      : reading;
    disconnect.hidden = !source && !request;
    newYork.hidden = source === NEW_YORK && !!(live || request);
    render(actualLight, actualWeather, live?.current.wind_speed_10m ?? 12, effects);
  };
  const resetPreview = () => {
    lighting.value = weather.value = season.value = "auto";
    tick();
  };
  lighting.onchange = weather.onchange = season.onchange = tick;
  $("#auto").onclick = resetPreview;
  function start(message, keepResults = false) {
    request?.abort();
    request = new AbortController();
    if (!keepResults) results.replaceChildren();
    status.textContent = message;
    disconnect.hidden = false;
    return ++generation;
  }
  function finish(message) {
    request = null;
    status.textContent = message;
    tick();
  }
  async function load(place, background = false) {
    const id = start(background ? "Updating weather…" : "Checking weather…", background);
    const controller = request;
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const data = await json(forecastUrl(place), controller.signal);
      if (id !== generation) return;
      if (!Number.isFinite(data.current?.weather_code) || !Number.isFinite(data.current.temperature_2m))
        throw Error();
      sceneTime(new Date(), data);
      live = data;
      source = place === NEW_YORK ? NEW_YORK : { ...place, timezone: data.timezone ?? place.timezone };
      if (!background) resetPreview();
      finish(results.children.length ? "Choose a city." : "Live weather connected.");
    } catch {
      if (id !== generation) return;
      if (background) live = null;
      finish(
        live
          ? "Weather unavailable. Keeping the previous location."
          : "Weather unavailable. Using " +
              (source ? source.name + " time and seasonal light." : "your device clock.")
      );
    } finally {
      clearTimeout(timer);
    }
  }
  newYork.onclick = () => {
    form.reset();
    results.replaceChildren();
    source = NEW_YORK;
    live = null;
    load(NEW_YORK, true);
    resetPreview();
  };
  disconnect.onclick = () => {
    ++generation;
    request?.abort();
    source = null;
    live = null;
    results.replaceChildren();
    form.reset();
    finish("Using your device clock.");
    resetPreview();
  };
  local.onclick = () => {
    const id = start("Waiting for location permission…");
    if (!navigator.geolocation) return finish("Location unavailable. Try a city name.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (id === generation)
          load({
            name: "Local weather",
            latitude: +coords.latitude.toFixed(1),
            longitude: +coords.longitude.toFixed(1),
          });
      },
      () => {
        if (id === generation) finish("Location unavailable. You can enter a city or keep the current view.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const city = $("#city-name").value.trim();
    if (city.length < 2) {
      status.textContent = "Enter at least two letters.";
      return;
    }
    const id = start("Finding cities…"),
      controller = request;
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const query = new URLSearchParams({ name: city, count: "4", language: "en", format: "json" });
      const data = await json("https://geocoding-api.open-meteo.com/v1/search?" + query, controller.signal);
      if (id !== generation) return;
      for (const place of data.results ?? []) {
        const button = document.createElement("button");
        button.textContent = [...new Set([place.name, place.admin1, place.country].filter(Boolean))].join(
          ", "
        );
        button.onclick = () => load(place);
        results.append(button);
      }
      finish(results.children.length ? "Choose a city." : "No results. Try another city.");
    } catch {
      if (id === generation) finish("City search unavailable. Try again later.");
    } finally {
      clearTimeout(timeout);
    }
  };
  load(NEW_YORK, true);
  tick();
  setInterval(tick, 15000);
  setInterval(
    () => {
      if (source && !request) load(source, true);
    },
    15 * 60 * 1000
  );
}
