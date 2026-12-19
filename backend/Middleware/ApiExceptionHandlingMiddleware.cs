using System.Text.Json;
using AmagosoDL.Api.Common;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Middleware;

public class ApiExceptionHandlingMiddleware(RequestDelegate next, ILogger<ApiExceptionHandlingMiddleware> logger)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task Invoke(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (AppException ex)
        {
            logger.LogInformation("{Code} at {Path}: {Message}", ex.Code, context.Request.Path, ex.Message);
            await Write(context, ex.StatusCode, ex.Message, ex.Code);
        }
        catch (DbUpdateException ex) when (ex.InnerException?.Message.Contains("23505") == true
                                           || ex.InnerException?.Message.Contains("duplicate key", StringComparison.OrdinalIgnoreCase) == true)
        {
            logger.LogWarning(ex, "Unique constraint violation at {Path}", context.Request.Path);
            await Write(context, StatusCodes.Status409Conflict, "This record already exists.", "CONFLICT");
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            // Client went away; nothing to write.
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unhandled exception at {Method} {Path}", context.Request.Method, context.Request.Path);
            await Write(context, StatusCodes.Status500InternalServerError, "An unexpected error occurred.", "INTERNAL_SERVER_ERROR");
        }
    }

    private static Task Write(HttpContext context, int status, string message, string code)
    {
        if (context.Response.HasStarted) return Task.CompletedTask;
        context.Response.StatusCode = status;
        context.Response.ContentType = "application/json";
        return context.Response.WriteAsync(JsonSerializer.Serialize(new ApiResponse<object>(false, message, null, code), Json));
    }
}
