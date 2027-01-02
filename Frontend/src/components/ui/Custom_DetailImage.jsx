import { ImageOff } from "lucide-react";
import { CustomImageViewer } from "./Custom_ImageViewer";

export default function DetailImage({ title, imageUrl, altText, noImageText }) {
  return (
    <figure className="flex min-w-0 flex-col">
      <figcaption className="mb-3 text-base font-semibold text-gray-950 sm:text-lg">{title}</figcaption>
      <div className="grid min-h-50 min-w-0 flex-1 grid-cols-1 place-items-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50 p-3 sm:min-h-56">
        {imageUrl ? (
          <div className="min-w-0 max-w-full">
            <CustomImageViewer src={imageUrl} alt={altText} className="max-h-44 max-w-full sm:max-h-49" fullSize showControls />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 px-2 text-center text-sm text-gray-600">
            <ImageOff aria-hidden="true" className="size-7 text-gray-400" />
            <p>{noImageText}</p>
          </div>
        )}
      </div>
    </figure>
  );
}
