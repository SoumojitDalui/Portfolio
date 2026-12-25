import assert from "node:assert/strict";
import test from "node:test";
import {
  NEW_YORK,
  sceneTime,
  seasonAt,
  weatherKind,
  weatherEffects,
  forecastUrl,
} from "../assets/js/conditions.js";

test("offline lighting follows the device clock at each transition", () => {
  for (const [hour, minute, light] of [
    [0, 0, "night"],
    [5, 29, "night"],
    [5, 30, "twilight"],
    [7, 0, "day"],
    [16, 59, "day"],
    [17, 0, "twilight"],
    [19, 0, "night"],
  ]) {
    const time = sceneTime(new Date(2026, 4, 1, hour, minute));
    assert.equal(time.light, light);
    assert.equal(time.clock, [hour, minute].map((n) => String(n).padStart(2, "0")).join(":"));
  }
});

test("live lighting uses local solar events and the selected time zone", () => {
  const date = new Date("2026-12-02T20:50:00Z");
  const sunrise = date.getTime() / 1000 + 1200;
  const forecast = {
    timezone: "Asia/Tokyo",
    current: { is_day: 0 },
    daily: { sunrise: [sunrise], sunset: [null] },
  };
  assert.deepEqual(sceneTime(date, forecast), { clock: "05:50", light: "twilight" });
  assert.equal(sceneTime(new Date((sunrise - 3600) * 1000), forecast).light, "night");
  forecast.current.is_day = 1;
  assert.equal(sceneTime(new Date((sunrise + 3600) * 1000), forecast).light, "day");
});

test("weather codes produce the six supported effects", () => {
  for (const [kind, codes] of Object.entries({
    clear: [0, 1],
    cloudy: [2, 3],
    fog: [45, 48],
    rain: [51, 57, 61, 67, 80, 82],
    snow: [71, 73, 75, 77, 85, 86],
    storm: [95, 96, 99],
  }))
    for (const code of codes) assert.equal(weatherKind(code), kind);
});

test("forecast requests round both coordinates and ask for local solar times", () => {
  const url = new URL(forecastUrl({ latitude: 40.73456, longitude: -73.97771 }));
  assert.equal(url.hostname, "api.open-meteo.com");
  assert.equal(url.searchParams.get("latitude"), "40.7");
  assert.equal(url.searchParams.get("longitude"), "-74.0");
  assert.equal(url.searchParams.get("timezone"), "auto");
  assert.equal(url.searchParams.get("daily"), "sunrise,sunset");
  assert.equal(url.searchParams.get("timeformat"), "unixtime");
});

test("New York switches meteorological seasons at local midnight, including daylight time", () => {
  for (const [start, before, after] of [
    ["2026-03-01T05:00:00Z", "winter", "spring"],
    ["2026-06-01T04:00:00Z", "spring", "summer"],
    ["2026-09-01T04:00:00Z", "summer", "autumn"],
    ["2026-12-01T05:00:00Z", "autumn", "winter"],
  ]) {
    const midnight = new Date(start);
    assert.equal(seasonAt(new Date(+midnight - 1), NEW_YORK.timezone), before);
    assert.equal(seasonAt(midnight, NEW_YORK.timezone), after);
    assert.equal(sceneTime(midnight, null, NEW_YORK.timezone).clock, "00:00");
  }
  assert.equal(seasonAt(new Date("2026-01-01T12:00:00Z"), "Australia/Sydney", -33.9), "summer");
});

test("New York requests current cloud cover, wind, precipitation type and snow depth", () => {
  const params = new URL(forecastUrl(NEW_YORK)).searchParams;
  assert.equal(params.get("latitude"), "40.7");
  assert.equal(params.get("longitude"), "-74.0");
  for (const key of ["cloud_cover", "snow_depth", "weather_code", "wind_speed_10m"])
    assert.ok(params.get("current").split(",").includes(key));
});

test("roof cover can outlast a storm and is independent of falling snow", () => {
  const clear = weatherEffects({ weather_code: 0, cloud_cover: 3, snow_depth: 0.03 });
  assert.equal(clear.cloud, 0.03);
  assert.equal(clear.cover, 0.5);
  assert.equal(clear.intensity, undefined);
  assert.equal(weatherEffects({ weather_code: 71, snow_depth: 0 }).cover, 0);
  assert.equal(weatherEffects({ snow_depth: 0.8 }).cover, 1);
  assert.equal(weatherEffects().cover, 0);
});

test("drizzle, rain and snow respond to the reported intensity", () => {
  const strength = (weather_code) => weatherEffects({ weather_code }).intensity;
  for (const codes of [
    [51, 61, 63, 65],
    [71, 73, 75],
    [85, 86],
  ]) {
    for (let i = 1; i < codes.length; i++) assert.ok(strength(codes[i]) > strength(codes[i - 1]));
  }
  assert.equal(weatherKind(65), "rain");
  assert.equal(weatherKind(95), "storm");
});
