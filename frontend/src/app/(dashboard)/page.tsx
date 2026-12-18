
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";

type DashboardRecentFinding = {
  id: number;
  title: string;
  severity: string;
  status: string;
  assetName: string;
  scanner: string;
  createdAt: string;
};

type DashboardScannerDistribution = {
  scanner: string;
  count: number;
};

type DashboardSummary = {
  totalFindings: number;
  criticalFindings: number;
  highFindings: number;
  mediumFindings: number;
  lowFindings: number;
  openFindings: number;
  inProgressFindings: number;
  resolvedFindings: number;
  falsePositiveFindings: number;
  wontFixFindings: number;
  recentFindings: DashboardRecentFinding[];
  scannerDistribution: DashboardScannerDistribution[];
};

const emptySummary: DashboardSummary = {
  totalFindings: 0,
  criticalFindings: 0,
  highFindings: 0,
  mediumFindings: 0,
  lowFindings: 0,
  openFindings: 0,
  inProgressFindings: 0,
  resolvedFindings: 0,
  falsePositiveFindings: 0,
  wontFixFindings: 0,
  recentFindings: [],
  scannerDistribution: [],
};

export default function Home() {
  const {
    user,
    isLoading: authLoading,
  } = useAuth();

  const [summary, setSummary] = useState<DashboardSummary>(emptySummary);
  const [loading, setLoading] = useState(true);

  const [systemStatus, setSystemStatus] = useState<
    "Operational" | "Unavailable"
  >("Unavailable");

  const [systemStatusLoading, setSystemStatusLoading] = useState(true);

  // Dashboard finding statistics
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      setLoading(false);
      return;
    }

    const fetchDashboardSummary = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          console.error("Dashboard için authentication token bulunamadı.");
          return;
        }

        const response = await fetch(
          "http://localhost:5245/api/findings/dashboard-summary",
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
          }
        );

        if (!response.ok) {
          const errorData = await response.json().catch(() => null);

          console.error(
            "Dashboard bulguları alınamadı:",
            errorData
          );

          return;
        }

        const data = await response.json();

        setSummary({
          ...emptySummary,
          ...data,
          recentFindings: data.recentFindings ?? [],
          scannerDistribution: data.scannerDistribution ?? [],
        });
      } catch (error) {
        console.error(
          "Dashboard bağlantı hatası:",
          error
        );
      } finally {
        setLoading(false);
      }
    };

    void fetchDashboardSummary();
  }, [user, authLoading]);

  // System Status - mevcut kontrol korunmuştur.
  useEffect(() => {
    const checkSystemStatus = async () => {
      try {
        const response = await fetch(
          "http://localhost:5245/api/health"
        );

        if (!response.ok) {
          setSystemStatus("Unavailable");
          return;
        }

        const data = await response.json();

        if (data.status === "Operational") {
          setSystemStatus("Operational");
        } else {
          setSystemStatus("Unavailable");
        }
      } catch (error) {
        console.error(
          "System status kontrolü başarısız:",
          error
        );

        setSystemStatus("Unavailable");
      } finally {
        setSystemStatusLoading(false);
      }
    };

    void checkSystemStatus();
  }, []);

  const statistics = [
    {
      title: "Total Findings",
      value: summary.totalFindings,
      description: "Findings in latest completed scans",
      color: "text-gray-900",
    },
    {
      title: "Critical",
      value: summary.criticalFindings,
      description: "Critical severity findings",
      color: "text-red-600",
    },
    {
      title: "High",
      value: summary.highFindings,
      description: "High severity findings",
      color: "text-orange-600",
    },
    {
      title: "Medium",
      value: summary.mediumFindings,
      description: "Medium severity findings",
      color: "text-yellow-600",
    },
    {
      title: "Low",
      value: summary.lowFindings,
      description: "Low severity findings",
      color: "text-blue-600",
    },
  ];

  const statusStatistics = [
    {
      title: "Open",
      value: summary.openFindings,
      color: "bg-red-500",
    },
    {
      title: "In Progress",
      value: summary.inProgressFindings,
      color: "bg-yellow-500",
    },
    {
      title: "Resolved",
      value: summary.resolvedFindings,
      color: "bg-green-500",
    },
    {
      title: "False Positive",
      value: summary.falsePositiveFindings,
      color: "bg-purple-500",
    },
    {
      title: "Won't Fix",
      value: summary.wontFixFindings,
      color: "bg-gray-500",
    },
  ];

  const totalScannerFindings = summary.scannerDistribution.reduce(
    (total, item) => total + item.count,
    0
  );

  const getSeverityColor = (severity: string) => {
    switch (severity.toUpperCase()) {
      case "CRITICAL":
        return "bg-red-100 text-red-700";
      case "HIGH":
        return "bg-orange-100 text-orange-700";
      case "MEDIUM":
        return "bg-yellow-100 text-yellow-700";
      case "LOW":
        return "bg-blue-100 text-blue-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status.toUpperCase()) {
      case "OPEN":
        return "bg-red-100 text-red-700";
      case "IN PROGRESS":
        return "bg-yellow-100 text-yellow-700";
      case "RESOLVED":
        return "bg-green-100 text-green-700";
      case "FALSEPOSITIVE":
      case "FALSE POSITIVE":
        return "bg-purple-100 text-purple-700";
      case "WON'T FIX":
      case "WONT FIX":
        return "bg-gray-100 text-gray-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  return (
    <div className="p-8">

      {/* Page Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Dashboard
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Overview of security findings across the system.
        </p>
      </div>

      {/* Loading */}
      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
          Loading dashboard...
        </div>
      ) : (
        <>
          {/* Finding Statistics */}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {statistics.map((statistic) => (
              <div
                key={statistic.title}
                className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <p className="text-sm text-gray-500">
                  {statistic.title}
                </p>

                <p className={`mt-2 text-3xl font-bold ${statistic.color}`}>
                  {statistic.value}
                </p>

                <p className="mt-2 text-xs text-gray-500">
                  {statistic.description}
                </p>
              </div>
            ))}

            {/* System Status */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <p className="text-sm text-gray-500">
                System Status
              </p>

              {systemStatusLoading ? (
                <div className="mt-3">
                  <p className="text-lg font-semibold text-gray-500">
                    Checking...
                  </p>

                  <p className="mt-2 text-xs text-gray-500">
                    Checking system availability
                  </p>
                </div>
              ) : (
                <>
                  <div className="mt-3 flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${systemStatus === "Operational"
                        ? "bg-green-500"
                        : "bg-red-500"
                        }`}
                    />

                    <p
                      className={`text-lg font-semibold ${systemStatus === "Operational"
                        ? "text-green-600"
                        : "text-red-600"
                        }`}
                    >
                      {systemStatus}
                    </p>
                  </div>

                  <p className="mt-2 text-xs text-gray-500">
                    {systemStatus === "Operational"
                      ? "All systems are running normally"
                      : "Backend service is unavailable"}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Finding Status Overview */}
          <div className="mt-8">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">
              Finding Status Overview
            </h2>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {statusStatistics.map((statistic) => (
                <div
                  key={statistic.title}
                  className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
                >
                  <div>
                    <p className="text-sm text-gray-500">
                      {statistic.title}
                    </p>

                    <p className="mt-2 text-2xl font-bold text-gray-900">
                      {statistic.value}
                    </p>
                  </div>

                  <span
                    className={`h-3 w-3 rounded-full ${statistic.color}`}
                  />
                </div>
              ))}
            </div>
          </div>


          {/* Lower Section */}
          <div className="mt-8 grid gap-6 lg:grid-cols-2">

            {/* Scanner Distribution */}
            <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
              <div className="border-b border-gray-200 px-6 py-5">
                <h2 className="text-lg font-semibold text-gray-900">
                  Findings by Scanner
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Distribution of findings across scanners.
                </p>
              </div>

              <div className="space-y-12 px-6 py-7">
                {summary.scannerDistribution.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    No scanner data available.
                  </p>
                ) : (
                  summary.scannerDistribution.map((item) => {
                    const percentage =
                      totalScannerFindings > 0
                        ? (item.count / totalScannerFindings) * 100
                        : 0;

                    return (
                      <div key={item.scanner}>
                        <div className="mb-6 flex items-center justify-between">
                          <span className="text-base font-semibold text-gray-800">
                            {item.scanner}
                          </span>

                          <span className="text-base font-semibold text-gray-700">
                            {item.count}
                          </span>
                        </div>

                        <div className="h-3 rounded-full bg-gray-100">
                          <div
                            className="h-3 rounded-full bg-blue-700 transition-all"
                            style={{
                              width: `${percentage}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Recent Findings */}
            <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
              <div className="border-b border-gray-200 px-6 py-5">
                <h2 className="text-lg font-semibold text-gray-900">
                  Recent Findings
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Latest findings from completed scans.
                </p>
              </div>

              <div className="divide-y divide-gray-100">
                {summary.recentFindings.length === 0 ? (
                  <p className="px-6 py-6 text-sm text-gray-500">
                    No findings available.
                  </p>
                ) : (
                  summary.recentFindings.map((finding) => (
                    <div
                      key={finding.id}
                      className="px-6 py-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-900">
                            {finding.title || "Untitled Finding"}
                          </p>

                          <p className="mt-1 text-xs text-gray-500">
                            {finding.assetName} · {finding.scanner}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${getSeverityColor(
                            finding.severity
                          )}`}
                        >
                          {finding.severity}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${getStatusColor(
                            finding.status
                          )}`}
                        >
                          {finding.status}
                        </span>

                        <span className="text-xs text-gray-400">
                          {new Date(finding.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>


        </>
      )}
    </div>
  );
}
