# Amagoso Books API (.NET 8) — container image for Render or any Docker host.
# Build context: the backend/ folder.  docker build -t amagoso-api backend
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY AmagosoDL.Api.csproj ./
RUN dotnet restore AmagosoDL.Api.csproj
COPY . .
RUN dotnet publish AmagosoDL.Api.csproj -c Release -o /app --no-restore /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_RUNNING_IN_CONTAINER=true
# Render (and most hosts) pass the port to listen on in $PORT.
EXPOSE 10000
USER app
CMD ["sh", "-c", "ASPNETCORE_URLS=http://0.0.0.0:${PORT:-10000} exec dotnet AmagosoDL.Api.dll"]
