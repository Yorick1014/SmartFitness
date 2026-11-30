import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  createVoiceListener,
  localRecognition,
  localVoiceOptions,
} from "../services/speech";

export function useVoiceCommands(allowed, onCommand) {
  const [api] = useState(() => localRecognition());
  const [availability, setAvailability] = useState(
    api ? "checking" : "unavailable",
  );
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const listener = useRef(null);
  const commandHandler = useRef(onCommand);

  useLayoutEffect(() => {
    commandHandler.current = onCommand;
  }, [onCommand]);

  useEffect(() => {
    if (!api) return;
    let cancelled = false;
    void api
      .available(localVoiceOptions)
      .then((value) => {
        if (!cancelled) setAvailability(value);
      })
      .catch(() => {
        if (!cancelled) setAvailability("unavailable");
      });
    return () => {
      cancelled = true;
    };
  }, [api]);

  useEffect(() => {
    if (allowed) return () => listener.current?.stop();
    listener.current = null;
    setStatus("idle");
    setMessage("");
  }, [allowed]);

  async function install() {
    if (!api || availability === "downloading") return;
    setAvailability("downloading");
    setMessage("");
    try {
      const installed = await api.install(localVoiceOptions);
      setAvailability(installed ? "available" : "downloadable");
      if (!installed)
        setMessage("English voice pack download didn’t finish. Try again.");
    } catch {
      setAvailability("downloadable");
      setMessage("Chrome couldn’t install the English voice pack. Try again.");
    }
  }

  function start() {
    if (!allowed || availability !== "available") return;
    listener.current?.stop();
    function report(phase, text = "") {
      setStatus(phase);
      setMessage(text);
    }
    const controller = createVoiceListener(api, {
      onStatus: report,
      isSpeaking: () => Boolean(window.speechSynthesis?.speaking),
      onCommand: (command, text) => {
        setMessage(`Heard: ${text}`);
        commandHandler.current(command);
      },
    });
    listener.current = controller;
    controller.start();
  }

  function stop() {
    listener.current?.stop();
    listener.current = null;
    setStatus("idle");
    setMessage("");
  }

  return { availability, status, message, install, start, stop };
}
