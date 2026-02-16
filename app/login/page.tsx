"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type UserRole = "creator" | "parent" | "admin";

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<UserRole>("creator");
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    // Determine mutation based on role
    let mutation = "";
    let variables: any = {
      email: formData.email,
      password: formData.password,
    };
    let responseKey = "";

    if (role === "creator") {
      mutation = `
        mutation LoginCreator($input: CreatorLoginInput!) {
          loginCreator(creatorCredentials: $input) {
            creator { id userId email firstName lastName }
            errors { field message }
          }
        }
      `;
      variables = {
        input: {
          email: formData.email,
          password: formData.password,
          region: "NA",
          country: "Nigeria",
        }
      };
      responseKey = "loginCreator";
    } else if (role === "parent") {
      mutation = `
        mutation LoginParent($email: String!, $password: String!) {
          loginParent(email: $email, password: $password) {
            parent { id userId email firstName lastName }
            errors { field message }
          }
        }
      `;
      responseKey = "loginParent";
    } else if (role === "admin") {
      mutation = `
        mutation LoginAdmin($email: String!, $password: String!, $region: String!, $country: String!) {
          loginAdmin(email: $email, password: $password, region: $region, country: $country) {
            admin { id userId email firstName lastName }
            errors { field message }
          }
        }
      `;
      variables.region = "NA";
      variables.country = "Nigeria";
      responseKey = "loginAdmin";
    }

    try {
      const response = await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          query: mutation,
          variables,
        }),
      });

      const result = await response.json();

      if (result.errors) {
        setError(result.errors[0].message);
      } else if (result.data?.[responseKey]?.errors) {
        setError(result.data[responseKey].errors[0].message);
      } else if (result.data?.[responseKey]) {
        // Success
        router.push("/");
      } else {
        setError("Login failed (Unknown error)");
      }
    } catch (err) {
      setError("Failed to connect to server");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-10 rounded-xl shadow-lg text-black">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            Sign in to your account
          </h2>
          <div className="mt-4 flex justify-center space-x-4">
            {(["creator", "parent", "admin"] as UserRole[]).map((r) => (
              <button
                key={r}
                onClick={() => setRole(r)}
                className={`px-4 py-2 text-sm font-medium rounded-md capitalize ${
                  role === r
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded text-sm border border-red-200">
              {error}
            </div>
          )}
          <div className="rounded-md shadow-sm -space-y-px">
            <div>
              <input
                name="email"
                type="email"
                required
                className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-t-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm text-black"
                placeholder="Email address"
                value={formData.email}
                onChange={handleChange}
              />
            </div>
            <div>
              <input
                name="password"
                type="password"
                required
                className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-b-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm text-black"
                placeholder="Password"
                value={formData.password}
                onChange={handleChange}
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
            >
              {loading ? "Signing in..." : `Sign in as ${role}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
