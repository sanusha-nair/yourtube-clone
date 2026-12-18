import React, { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Textarea } from "./ui/textarea";
import { Button } from "./ui/button";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useUser } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosinstance";

interface Comment {
  _id: string;
  videoid: string;
  userid: {
    _id: string;
    name: string;
    image: string;
    location: string;
  };
  commentbody: string;
  usercommented: string;
  commentedon: string;
  likes: string[];
  dislikes: string[];
  parentComment: string | null;
  isEdited: boolean;
  isDeleted: boolean;
  moderationStatus: string;
  editHistory?: {
    previousText: string;
    editedAt: string;
  }[];
}

interface MentionUser {
  _id: string;
  name: string;
  channelname?: string;
  image?: string;
}

const Comments = ({ videoId }: any) => {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [showHistoryId, setShowHistoryId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [translatedComments, setTranslatedComments] = useState<{
    [key: string]: string;
  }>({});

  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState("newest");
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionUsers, setMentionUsers] = useState<MentionUser[]>([]);

  const [reportingCommentId, setReportingCommentId] = useState<string | null>(
    null,
  );
  const [reportReason, setReportReason] = useState("Spam");
  const [reportDetails, setReportDetails] = useState("");

  const { user } = useUser();

  const loadComments = async () => {
    try {
      const res = await axiosInstance.get(`/comment/${videoId}`);
      setComments(res.data);
    } catch (error: any) {
      console.log(
        "LOAD COMMENTS ERROR:",
        error.response?.status,
        error.response?.data,
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (videoId) {
      setLoading(true);
      loadComments();
    }
  }, [videoId]);

  useEffect(() => {
    if (mentionQuery === null) {
      setMentionUsers([]);
      return;
    }

    const searchUsers = async () => {
      try {
        const res = await axiosInstance.get("/user/search", {
          params: { q: mentionQuery },
        });
        setMentionUsers(res.data);
      } catch (error) {
        console.error("Mention search error:", error);
        setMentionUsers([]);
      }
    };

    searchUsers();
  }, [mentionQuery]);

  const handleSubmitComment = async () => {
    if (isSubmitting || !user || !newComment.trim()) return;

    setIsSubmitting(true);

    try {
      await axiosInstance.post("/comment/postcomment", {
        videoid: videoId,
        userid: user._id,
        commentbody: newComment.trim(),
        usercommented: user.name || "Anonymous",
        parentComment: null,
      });

      await loadComments();
      setNewComment("");
      setMentionQuery(null);
      setMentionUsers([]);
    } catch (error: any) {
      console.error("Error adding comment:", error);
      alert(error.response?.data?.message || "Unable to post comment");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReply = async (parentId: string) => {
    if (!user || !replyText.trim()) return;

    try {
      await axiosInstance.post("/comment/postcomment", {
        videoid: videoId,
        userid: user._id,
        commentbody: replyText.trim(),
        usercommented: user.name || "Anonymous",
        parentComment: parentId,
      });

      setReplyText("");
      setReplyToId(null);
      await loadComments();
    } catch (error) {
      console.error("Error posting reply:", error);
    }
  };

  const handleEdit = (comment: Comment) => {
    setEditingCommentId(comment._id);
    setEditText(comment.commentbody);
  };

  const handleUpdateComment = async (commentId: string) => {
    if (!user?._id) {
      alert("Please login first");
      return;
    }

    if (!editText.trim()) {
      alert("Comment cannot be empty");
      return;
    }

    try {
      await axiosInstance.post(`/comment/editcomment/${commentId}`, {
        commentbody: editText.trim(),
        userid: user._id,
      });

      setEditingCommentId(null);
      setEditText("");
      await loadComments();
    } catch (error: any) {
      console.log("EDIT ERROR:", error);
      alert(error.response?.data?.message || "Unable to edit comment");
    }
  };

  const handleDelete = async (commentId: string) => {
    if (!user?._id) {
      alert("Please login first");
      return;
    }

    const confirmDelete = window.confirm(
      "Are you sure you want to delete this comment?",
    );

    if (!confirmDelete) return;

    try {
      await axiosInstance.delete(`/comment/deletecomment/${commentId}`, {
        data: { userid: user._id },
      });

      await loadComments();
    } catch (error: any) {
      console.log("DELETE ERROR:", error);
      alert(error.response?.data?.message || "Unable to delete comment");
    }
  };

  const handleReaction = async (
    commentId: string,
    reaction: "like" | "dislike",
  ) => {
    if (!user?._id) {
      alert("Please sign in to react to a comment.");
      return;
    }

    try {
      const res = await axiosInstance.post(`/comment/reaction/${commentId}`, {
        userid: user._id,
        reaction,
      });

      setComments((prev) =>
        prev.map((c) =>
          c._id === commentId
            ? {
                ...c,
                likes: res.data.likes,
                dislikes: res.data.dislikes,
              }
            : c,
        ),
      );
    } catch (error) {
      console.log("Error updating reaction:", error);
    }
  };

  const handleTranslate = async (commentId: string) => {
    const targetLanguage = user?.preferredLanguage || "English";
    setTranslatingId(commentId);

    try {
      const res = await axiosInstance.post(`/comment/translate/${commentId}`, {
        targetLanguage,
      });

      setTranslatedComments((prev) => ({
        ...prev,
        [commentId]: res.data.translatedText,
      }));
    } catch (error: any) {
      console.error("Translation error:", error);
      alert(error.response?.data?.message || "Unable to translate comment");
    } finally {
      setTranslatingId(null);
    }
  };

  const handleReportComment = async (commentId: string) => {
    if (!user?._id) {
      alert("Please sign in to report a comment.");
      return;
    }

    try {
      await axiosInstance.post(`/comment/report/${commentId}`, {
        userid: user._id,
        reason: reportReason,
        details: reportDetails.trim(),
      });

      alert("Comment reported successfully.");

      setReportingCommentId(null);
      setReportReason("Spam");
      setReportDetails("");

      await loadComments();
    } catch (error: any) {
      alert(error.response?.data?.message || "Unable to report comment");
    }
  };

  const renderComment = (comment: Comment, isReply = false) => {
    const replies = comments.filter((c) => c.parentComment === comment._id);

    const commentUserId = comment.userid?._id?.toString();
    const currentUserId = user?._id?.toString();
    const isOwner = !!currentUserId && commentUserId === currentUserId;

    const commentAge = Date.now() - new Date(comment.commentedon).getTime();

    const canEditOrDelete =
      isOwner && commentAge >= 0 && commentAge <= 15 * 60 * 1000;

    return (
      <div
        key={comment._id}
        className={`flex items-start gap-2 sm:gap-4 min-w-0 w-full ${
          isReply
            ? "ml-3 sm:ml-10 mt-4 w-[calc(100%-0.75rem)] sm:w-[calc(100%-2.5rem)]"
            : ""
        }`}
      >
        <Avatar className="w-8 h-8 sm:w-10 sm:h-10 shrink-0">
          <AvatarImage src={comment.userid?.image || ""} />
          <AvatarFallback className="bg-secondary text-secondary-foreground text-xs sm:text-sm">
            {comment.userid?.name?.[0] || "U"}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0 overflow-hidden">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="font-medium text-xs sm:text-sm text-foreground break-words">
              {comment.userid?.name || comment.usercommented}
            </span>

            {comment.userid?.location && (
              <span className="text-[10px] sm:text-xs text-muted-foreground">
                • {comment.userid.location}
              </span>
            )}

            <span className="text-[10px] sm:text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(comment.commentedon))} ago
            </span>

            {comment.isEdited && (
              <span className="text-[10px] sm:text-xs text-muted-foreground">
                (edited)
              </span>
            )}
          </div>

          {editingCommentId === comment._id ? (
            <div className="space-y-2">
              <Textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                className="bg-background text-foreground border-border text-sm"
              />

              <div className="flex gap-2 justify-end flex-wrap">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleUpdateComment(comment._id)}
                >
                  Save
                </Button>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditingCommentId(null);
                    setEditText("");
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm sm:text-base text-foreground whitespace-pre-wrap break-words leading-relaxed">
                {(translatedComments[comment._id] || comment.commentbody)
                  .split(/(@[^\s]+)/g)
                  .map((part, index) =>
                    part.startsWith("@") ? (
                      <span key={index} className="text-blue-500 font-medium">
                        {part}
                      </span>
                    ) : (
                      <span key={index}>{part}</span>
                    ),
                  )}
              </p>

              <div className="mt-2">
                {translatedComments[comment._id] ? (
                  <button
                    className="text-xs text-blue-500 hover:underline"
                    onClick={() =>
                      setTranslatedComments((prev) => {
                        const updated = { ...prev };
                        delete updated[comment._id];
                        return updated;
                      })
                    }
                  >
                    Show original
                  </button>
                ) : (
                  <button
                    className="text-xs text-blue-500 hover:underline"
                    disabled={translatingId === comment._id}
                    onClick={() => handleTranslate(comment._id)}
                  >
                    {translatingId === comment._id
                      ? "Translating..."
                      : "Translate"}
                  </button>
                )}
              </div>

              {comment.editHistory && comment.editHistory.length > 0 && (
                <div className="mt-2">
                  <button
                    className="text-xs text-blue-500 hover:underline"
                    onClick={() =>
                      setShowHistoryId(
                        showHistoryId === comment._id ? null : comment._id,
                      )
                    }
                  >
                    {showHistoryId === comment._id
                      ? "Hide edit history"
                      : "View edit history"}
                  </button>

                  {showHistoryId === comment._id && (
                    <div className="mt-2 p-3 bg-secondary text-secondary-foreground rounded-md space-y-3">
                      <p className="text-sm font-medium">Previous versions</p>

                      {comment.editHistory.map((history, index) => (
                        <div
                          key={index}
                          className="border-b border-border pb-2"
                        >
                          <p className="text-sm break-words">
                            {history.previousText}
                          </p>

                          <p className="text-xs text-muted-foreground mt-1">
                            Edited{" "}
                            {formatDistanceToNow(new Date(history.editedAt))}{" "}
                            ago
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center gap-4 mt-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleReaction(comment._id, "like")}
                  className={`flex items-center gap-1 text-xs sm:text-sm cursor-pointer ${
                    comment.likes?.includes(user?._id || "")
                      ? "text-blue-500"
                      : "text-muted-foreground"
                  }`}
                >
                  <ThumbsUp size={16} />
                  {comment.likes?.length || 0}
                </button>

                <button
                  type="button"
                  onClick={() => handleReaction(comment._id, "dislike")}
                  className={`flex items-center gap-1 text-xs sm:text-sm cursor-pointer ${
                    comment.dislikes?.includes(user?._id || "")
                      ? "text-blue-500"
                      : "text-muted-foreground"
                  }`}
                >
                  <ThumbsDown size={16} />
                  {comment.dislikes?.length || 0}
                </button>
              </div>

              {canEditOrDelete && (
                <div className="flex gap-4 mt-2 text-xs sm:text-sm text-muted-foreground flex-wrap">
                  <button onClick={() => handleEdit(comment)}>Edit</button>

                  <button onClick={() => handleDelete(comment._id)}>
                    Delete
                  </button>
                </div>
              )}

              <div className="flex items-center gap-4 mt-2 flex-wrap">
                {user && (
                  <button
                    className="text-xs sm:text-sm text-muted-foreground hover:text-blue-500"
                    onClick={() => {
                      setReplyToId(comment._id);
                      setReplyText("");
                    }}
                  >
                    Reply
                  </button>
                )}

                {user && (
                  <button
                    className="text-xs sm:text-sm text-muted-foreground hover:text-blue-500"
                    onClick={() => {
                      setReportingCommentId(
                        reportingCommentId === comment._id ? null : comment._id,
                      );
                    }}
                  >
                    Report
                  </button>
                )}
              </div>

              {reportingCommentId === comment._id && (
                <div className="mt-3 space-y-3 rounded-lg border border-border bg-card text-card-foreground p-3 sm:p-4 shadow-sm w-full min-w-0">
                  <p className="text-sm font-medium">Report this comment</p>

                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full rounded-md border border-border bg-background text-foreground p-2 text-sm"
                  >
                    <option value="Spam">Spam</option>
                    <option value="Harassment">Harassment</option>
                    <option value="Hate speech">Hate speech</option>
                    <option value="Inappropriate content">
                      Inappropriate content
                    </option>
                    <option value="Misinformation">Misinformation</option>
                    <option value="Other">Other</option>
                  </select>

                  <Textarea
                    placeholder="Additional details (optional)"
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    maxLength={500}
                    className="bg-background text-foreground border-border text-sm"
                  />

                  <div className="flex gap-2 flex-wrap">
                    <Button
                      size="sm"
                      onClick={() => handleReportComment(comment._id)}
                    >
                      Submit Report
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      className="bg-background text-foreground border-border hover:bg-accent"
                      onClick={() => {
                        setReportingCommentId(null);
                        setReportDetails("");
                        setReportReason("Spam");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {replyToId === comment._id && (
                <div className="mt-3 space-y-2 w-full min-w-0">
                  <Textarea
                    placeholder="Write a reply..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="bg-background text-foreground border-border text-sm"
                  />

                  <div className="flex gap-2 flex-wrap">
                    <Button
                      size="sm"
                      onClick={() => handleReply(comment._id)}
                      disabled={!replyText.trim()}
                    >
                      Reply
                    </Button>

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setReplyToId(null);
                        setReplyText("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}

          {replies.length > 0 && (
            <div className="mt-3 space-y-4 min-w-0">
              {replies.map((reply) => renderComment(reply, true))}
            </div>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="bg-background text-foreground text-sm p-2">
        Loading comments...
      </div>
    );
  }

  const parentComments = comments
    .filter((comment) => !comment.parentComment)
    .sort((a, b) => {
      if (sortBy === "newest") {
        return (
          new Date(b.commentedon).getTime() - new Date(a.commentedon).getTime()
        );
      }

      if (sortBy === "oldest") {
        return (
          new Date(a.commentedon).getTime() - new Date(b.commentedon).getTime()
        );
      }

      if (sortBy === "mostLiked") {
        return (b.likes?.length || 0) - (a.likes?.length || 0);
      }

      if (sortBy === "relevant") {
        const scoreA = (a.likes?.length || 0) - (a.dislikes?.length || 0);
        const scoreB = (b.likes?.length || 0) - (b.dislikes?.length || 0);
        return scoreB - scoreA;
      }

      return 0;
    });

  return (
    <div className="w-full min-w-0 space-y-5 sm:space-y-6 bg-background text-foreground">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-lg sm:text-xl font-semibold text-foreground">
          {comments.length} Comments
        </h2>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="max-w-full border border-border rounded-md px-2 sm:px-3 py-2 text-xs sm:text-sm bg-background text-foreground outline-none cursor-pointer"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="mostLiked">Most liked</option>
          <option value="relevant">Most relevant</option>
        </select>
      </div>

      {user ? (
        <div className="flex items-start gap-2 sm:gap-4 w-full min-w-0">
          <Avatar className="w-8 h-8 sm:w-10 sm:h-10 shrink-0">
            <AvatarImage src={user.image || ""} />
            <AvatarFallback className="bg-secondary text-secondary-foreground">
              {user.name?.[0] || "U"}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0 space-y-2">
            <Textarea
              placeholder="Add a comment... Type @ to mention someone"
              value={newComment}
              onChange={(e) => {
                const value = e.target.value;
                setNewComment(value);

                const words = value.split(/\s/);
                const lastWord = words[words.length - 1];

                if (lastWord.startsWith("@")) {
                  setMentionQuery(lastWord.substring(1));
                } else {
                  setMentionQuery(null);
                }
              }}
              className="min-h-[70px] sm:min-h-[80px] resize-none border-0 border-b-2 border-border rounded-none bg-background text-foreground placeholder:text-muted-foreground focus-visible:ring-0 text-sm sm:text-base"
            />

            {mentionQuery !== null && mentionUsers.length > 0 && (
              <div className="border border-border rounded-md shadow-md bg-popover text-popover-foreground max-h-48 overflow-y-auto">
                {mentionUsers.map((mentionedUser) => (
                  <button
                    type="button"
                    key={mentionedUser._id}
                    className="flex items-center gap-3 w-full p-2 hover:bg-accent text-left"
                    onClick={() => {
                      const words = newComment.split(/\s/);

                      words[words.length - 1] =
                        "@" + (mentionedUser.channelname || mentionedUser.name);

                      setNewComment(words.join(" ") + " ");
                      setMentionQuery(null);
                      setMentionUsers([]);
                    }}
                  >
                    <Avatar className="w-8 h-8 shrink-0">
                      <AvatarImage src={mentionedUser.image || ""} />
                      <AvatarFallback>
                        {mentionedUser.name?.[0] || "U"}
                      </AvatarFallback>
                    </Avatar>

                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {mentionedUser.channelname || mentionedUser.name}
                      </p>

                      <p className="text-xs text-muted-foreground truncate">
                        {mentionedUser.name}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="flex gap-2 justify-end flex-wrap">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setNewComment("");
                  setMentionQuery(null);
                  setMentionUsers([]);
                }}
                disabled={!newComment.trim()}
              >
                Cancel
              </Button>

              <Button
                size="sm"
                type="button"
                onClick={handleSubmitComment}
                disabled={!newComment.trim() || isSubmitting}
              >
                {isSubmitting ? "Posting..." : "Comment"}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Sign in to add a comment.
        </p>
      )}

      <div className="space-y-5 sm:space-y-6 min-w-0">
        {parentComments.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">
            No comments yet. Be the first to comment!
          </p>
        ) : (
          parentComments.map((comment) => renderComment(comment))
        )}
      </div>
    </div>
  );
};

export default Comments;
