"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CreateLessonPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    price: 0,
    scheduledStartTime: "",
    scheduledEndTime: "",
    maxParticipants: 100,
    tags: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const startTime = new Date(formData.scheduledStartTime);
      const endTime = new Date(formData.scheduledEndTime);

      if (startTime <= new Date()) {
        throw new Error("Start time must be in the future");
      }
      if (endTime <= startTime) {
        throw new Error("End time must be after start time");
      }

      const response = await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include", // Required for auth
        body: JSON.stringify({
          query: `
            mutation CreateLiveLesson($input: CreateLiveLessonInput!) {
              createLiveLesson(input: $input) {
                content {
                  title
                  liveLesson {
                    id
                  }
                }
                errors {
                  field
                  message
                }
              }
            }
          `,
          variables: {
            input: {
              title: formData.title,
              description: formData.description,
              price: parseFloat(formData.price.toString()),
              scheduledStartTime: startTime.toISOString(),
              scheduledEndTime: endTime.toISOString(),
              maxParticipants: parseInt(formData.maxParticipants.toString()),
              tags: formData.tags.split(",").map(t => t.trim()).filter(Boolean),
              difficulty: "BEGINNER", // Fixed: Use Enum Key
              language: "ENGLISH", // Fixed: Use Enum Key
              ageRange: "all ages" // Default
            },
          },
        }),
      });

      const result = await response.json();

      if (result.errors) {
        setError(result.errors[0].message);
      } else if (result.data?.createLiveLesson?.errors) {
        setError(result.data.createLiveLesson.errors[0].message);
      } else if (result.data?.createLiveLesson?.content?.liveLesson?.id) {
        // Success
        router.push("/");
      } else {
        setError("Failed to create lesson. Please check being logged in as Creator.");
      }
    } catch (err: any) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-xl mx-auto bg-white rounded-xl shadow-lg overflow-hidden">
        <div className="px-8 py-6 bg-gray-900 text-white">
          <h1 className="text-2xl font-bold">Schedule Live Lesson</h1>
          <p className="opacity-80 mt-1 text-sm">Create a new classroom session.</p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          {error && (
            <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
            <input
              type="text"
              name="title"
              required
              value={formData.title}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-black"
              placeholder="e.g. Advanced Calculus Workshop"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-black"
              placeholder="What will students learn?"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
             <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Price (Title)</label>
              <input
                type="number"
                name="price"
                min="0"
                value={formData.price}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-black"
              />
            </div>
            <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">Max Participants</label>
              <input
                type="number"
                name="maxParticipants"
                min="1"
                value={formData.maxParticipants}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-black"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
              <input
                type="datetime-local"
                name="scheduledStartTime"
                required
                value={formData.scheduledStartTime}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-black"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
              <input
                type="datetime-local"
                name="scheduledEndTime"
                required
                value={formData.scheduledEndTime}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-black"
              />
            </div>
          </div>
          
           <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tags (comma separated)</label>
            <input
              type="text"
              name="tags"
              value={formData.tags}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-black"
              placeholder="math, science, live"
            />
          </div>

          <div className="pt-4 flex items-center justify-end space-x-4">
            <button
              type="button"
              onClick={() => router.back()}
              className="text-gray-600 hover:text-gray-900 font-medium text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50 shadow-md"
            >
              {loading ? "Creating..." : "Create Lesson"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
