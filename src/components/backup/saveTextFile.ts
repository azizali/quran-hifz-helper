import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { isNativePlatform } from "../../_main/platform";

/** shared: handed to an app the reader chose. downloaded: in the browser's downloads. */
export type SaveResult = "shared" | "downloaded" | "cancelled";

const shareFromApp = async (name: string, text: string): Promise<SaveResult> => {
  const { uri } = await Filesystem.writeFile({
    path: name,
    directory: Directory.Cache,
    data: text,
    encoding: Encoding.UTF8,
  });
  try {
    await Share.share({ files: [uri], dialogTitle: "Keep your backup" });
    return "shared";
  } catch (error) {
    // The plugin says it with this message, and nothing else to tell it by.
    if (error instanceof Error && /cancell?ed/i.test(error.message)) return "cancelled";
    throw error;
  }
};

const download = (file: File): SaveResult => {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  // Some browsers read it only after the click has been handled.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "downloaded";
};

/** Phones and tablets, where a download is hard to find again and stays on the device. */
const isTouchDevice = () => window.matchMedia("(pointer: coarse)").matches;

const saveFromBrowser = async (name: string, text: string): Promise<SaveResult> => {
  const file = new File([text], name, { type: "text/plain" });
  if (!isTouchDevice() || !navigator.canShare?.({ files: [file] })) return download(file);
  try {
    await navigator.share({ files: [file] });
    return "shared";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    console.warn("The browser would not share the file, so it is downloaded:", error);
    return download(file);
  }
};

/** Lets the reader keep a text file: with the share sheet on a phone, as a download on a computer. */
export const saveTextFile = (name: string, text: string): Promise<SaveResult> =>
  isNativePlatform() ? shareFromApp(name, text) : saveFromBrowser(name, text);
