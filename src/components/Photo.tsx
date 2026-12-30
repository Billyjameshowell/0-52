"use client";

import { usePhotoUrl, type Post } from "@/lib/clientStore";

/** The full photo over its own thumbnail, so there is never an empty frame. */
export default function Photo({
  post,
  alt,
  className,
  loading,
}: {
  post: Post;
  alt: string;
  className: string;
  loading?: "lazy";
}) {
  const url = usePhotoUrl(post);

  return (
    <div
      data-photo
      className={`overflow-hidden bg-cover bg-center ${className}`}
      style={{ backgroundImage: `url(${post.thumbUrl})` }}
    >
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={alt}
          loading={loading}
          decoding={loading ? "async" : "sync"}
          draggable={false}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}
