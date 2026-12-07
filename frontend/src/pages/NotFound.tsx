import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md text-center">
      <h1 className="mb-2 text-4xl">Page not found</h1>
      <p className="mb-6 text-cocoa">That address does not match any page in the workshop.</p>
      <ButtonLink to="/">Back to start</ButtonLink>
    </div>
  );
}
