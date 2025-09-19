"use client";

import React, { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Textarea } from "./ui/textarea";
import { Button } from "./ui/button";
import { formatDistanceToNow } from "date-fns";
import { useUser } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosinstance";

type CommentDoc = {
  _id: string;
  videoid: string;
  userid: string;
  commentbody: string;
  usercommented: string;
  commentedon: string;
  city?: string;
  likedby?: string[];
  dislikedby?: string[];
  translated?: string; // client-only
};

const SAFE_TEXT_REGEX =
  /^[\p{L}\p{N}\p{M}\s.,!?'"()\-\u2013\u2014:;]*$/u;

const LANGS = [
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
];

const Comments = ({ videoId }: { videoId: string }) => {
  const [comments, setComments] = useState<CommentDoc[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(
    null
  );
  const [editText, setEditText] = useState("");
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [city, setCity] = useState<string>("Unknown");
  const [translating, setTranslating] = useState<Record<string, boolean>>(
    {}
  );

  // Detect city of commenter
  useEffect(() => {
    const getCity = async () => {
      try {
        const r = await fetch("https://ipapi.co/json/");
        const data = await r.json();
        if (data?.city) setCity(data.city);
      } catch {
        setCity("Unknown");
      }
    };
    getCity();
  }, []);

  useEffect(() => {
    loadComments();
  }, [videoId]);

  const loadComments = async () => {
    try {
      const res = await axiosInstance.get(`/comment/${videoId}`);
      setComments(
        (res.data || []).map((c: CommentDoc) => ({
          ...c,
          likedby: c.likedby || [],
          dislikedby: c.dislikedby || [],
        }))
      );
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div>Loading comments...</div>;
  }

  const handleSubmitComment = async () => {
    if (!user || !newComment.trim()) return;

    const text = newComment.trim();
    if (!SAFE_TEXT_REGEX.test(text)) {
      alert("Special characters are not allowed in comments.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axiosInstance.post("/comment/postcomment", {
        videoid: videoId,
        userid: user._id,
        commentbody: text,
        usercommented: user.name,
        city,
      });

      const saved: CommentDoc = res.data;
      setComments((prev) => [saved, ...prev]);
      setNewComment("");
    } catch (error) {
      console.error("Error adding comment:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (comment: CommentDoc) => {
    setEditingCommentId(comment._id);
    setEditText(comment.commentbody);
  };

  const handleUpdateComment = async () => {
    if (!editText.trim()) return;

    if (!SAFE_TEXT_REGEX.test(editText.trim())) {
      alert("Special characters are not allowed in comments.");
      return;
    }

    try {
      const res = await axiosInstance.post(
        `/comment/editcomment/${editingCommentId}`,
        { commentbody: editText.trim() }
      );
      if (res.data) {
        setComments((prev) =>
          prev.map((c) =>
            c._id === editingCommentId
              ? { ...c, commentbody: editText.trim() }
              : c
          )
        );
        setEditingCommentId(null);
        setEditText("");
      }
    } catch (error) {
      console.log(error);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await axiosInstance.delete(
        `/comment/deletecomment/${id}`
      );
      if (res.data.comment) {
        setComments((prev) => prev.filter((c) => c._id !== id));
      }
    } catch (error) {
      console.log(error);
    }
  };

  const handleLike = async (id: string) => {
    if (!user?._id) return;
    try {
      const res = await axiosInstance.post(`/comment/like/${id}`, {
        userid: user._id,
      });
      const updated: CommentDoc = res.data;
      setComments((prev) =>
        prev.map((c) => (c._id === id ? updated : c))
      );
    } catch (e) {
      console.log(e);
    }
  };

  const handleDislike = async (id: string) => {
    if (!user?._id) return;
    try {
      const res = await axiosInstance.post(`/comment/dislike/${id}`, {
        userid: user._id,
      });
      if (res.data?.deleted) {
        setComments((prev) => prev.filter((c) => c._id !== id));
      } else if (res.data?.comment) {
        setComments((prev) =>
          prev.map((c) => (c._id === id ? res.data.comment : c))
        );
      }
    } catch (e) {
      console.log(e);
    }
  };

  const handleTranslate = async (id: string, lang: string) => {
    if (!lang) return;
    setTranslating((t) => ({ ...t, [id]: true }));
    try {
      const comment = comments.find((c) => c._id === id);
      if (!comment) return;

      const res = await axiosInstance.post(`/comment/translate`, {
        text: comment.commentbody,
        targetLang: lang,
      });

      const translated = res.data?.translatedText || "";
      setComments((prev) =>
        prev.map((c) =>
          c._id === id ? { ...c, translated } : c
        )
      );
    } catch (e) {
      console.log("Translation error:", e);
      alert("Translation failed");
    } finally {
      setTranslating((t) => ({ ...t, [id]: false }));
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">
        {comments.length} Comments
      </h2>

      {user && (
        <div className="flex gap-4">
          <Avatar className="w-10 h-10">
            <AvatarImage src={user.image || ""} />
            <AvatarFallback>
              {user.name?.[0] || "U"}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 space-y-2">
            <Textarea
              placeholder="Add a comment..."
              value={newComment}
              onChange={(e: any) => setNewComment(e.target.value)}
              className="min-h-[80px] resize-none border-0 border-b-2 rounded-none focus-visible:ring-0"
            />
            <div className="flex gap-2 justify-end">
              <Button
                variant="ghost"
                onClick={() => setNewComment("")}
                disabled={!newComment.trim()}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmitComment}
                disabled={!newComment.trim() || isSubmitting}
              >
                Comment
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {comments.length === 0 ? (
          <p className="text-sm text-gray-500 italic">
            No comments yet. Be the first to comment!
          </p>
        ) : (
          comments.map((c) => {
            const youLiked = c.likedby?.includes(user?._id || "");
            const youDisliked = c.dislikedby?.includes(
              user?._id || ""
            );
            return (
              <div key={c._id} className="flex gap-4">
                <Avatar className="w-10 h-10">
                  <AvatarImage src="/placeholder.svg?height=40&width=40" />
                  <AvatarFallback>
                    {c.usercommented?.[0] || "U"}
                  </AvatarFallback>
                </Avatar>

                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1 text-sm">
                    <span className="font-medium">
                      {c.usercommented}
                    </span>
                    <span className="text-gray-600">
                      {formatDistanceToNow(new Date(c.commentedon))}{" "}
                      ago
                    </span>
                    <span className="text-gray-400">•</span>
                    <span className="text-gray-600">
                      🌍 {c.city || "Unknown"}
                    </span>
                  </div>

                  <p className="text-sm whitespace-pre-wrap">
                    {c.translated ? (
                      <>
                        <span className="block opacity-70 mb-1">
                          {c.commentbody}
                        </span>
                        <span className="block">{c.translated}</span>
                      </>
                    ) : (
                      c.commentbody
                    )}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-gray-600">
                    <button
                      onClick={() => handleLike(c._id)}
                      className={`px-2 py-1 rounded border ${
                        youLiked
                          ? "bg-green-600 text-white"
                          : ""
                      }`}
                    >
                      👍 {c.likedby?.length || 0}
                    </button>
                    <button
                      onClick={() => handleDislike(c._id)}
                      className={`px-2 py-1 rounded border ${
                        youDisliked
                          ? "bg-red-600 text-white"
                          : ""
                      }`}
                    >
                      👎 {c.dislikedby?.length || 0}
                    </button>

                    <div className="flex items-center gap-2">
                      <span>Translate to:</span>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v) handleTranslate(c._id, v);
                        }}
                        className="border rounded px-2 py-1"
                      >
                        <option value="" disabled>
                          Select
                        </option>
                        {LANGS.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                      {translating[c._id] && (
                        <span className="text-xs">
                          Translating…
                        </span>
                      )}
                    </div>

                    {c.userid === user?._id && (
                      <div className="flex items-center gap-2 ml-auto">
                        {editingCommentId === c._id ? (
                          <>
                            <Button
                              onClick={handleUpdateComment}
                              disabled={!editText.trim()}
                              size="sm"
                            >
                              Save
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingCommentId(null);
                                setEditText("");
                              }}
                            >
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => handleEdit(c)}
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDelete(c._id)}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {editingCommentId === c._id && (
                    <div className="mt-2">
                      <Textarea
                        value={editText}
                        onChange={(e) =>
                          setEditText(e.target.value)
                        }
                        className="min-h-[60px]"
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default Comments;
