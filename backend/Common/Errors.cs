namespace AmagosoDL.Api.Common;

/// <summary>Expected failures that map to a specific HTTP status in ApiExceptionHandlingMiddleware.</summary>
public abstract class AppException : Exception
{
    protected AppException(string message, string code) : base(message) => Code = code;
    public string Code { get; }
    public abstract int StatusCode { get; }
}

public sealed class NotFoundException(string message = "Not found.") : AppException(message, "NOT_FOUND")
{
    public override int StatusCode => StatusCodes.Status404NotFound;
}

public sealed class ForbiddenException(string message = "You are not authorised to perform this action.") : AppException(message, "FORBIDDEN")
{
    public override int StatusCode => StatusCodes.Status403Forbidden;
}

public sealed class ValidationException(string message) : AppException(message, "VALIDATION_FAILED")
{
    public override int StatusCode => StatusCodes.Status400BadRequest;
}

public sealed class ConflictException(string message) : AppException(message, "CONFLICT")
{
    public override int StatusCode => StatusCodes.Status409Conflict;
}

public sealed class PaymentRequiredException(string message = "You need to purchase this book or have an active library membership to read it.")
    : AppException(message, "ACCESS_REQUIRED")
{
    public override int StatusCode => StatusCodes.Status402PaymentRequired;
}

public sealed class ServiceUnavailableException(string message) : AppException(message, "SERVICE_UNAVAILABLE")
{
    public override int StatusCode => StatusCodes.Status503ServiceUnavailable;
}

/// <summary>Uniform response envelope used by every endpoint.</summary>
public record ApiResponse<T>(bool Success, string? Message, T? Data, string? Code = null)
{
    public static ApiResponse<T> Ok(T data, string? message = null) => new(true, message, data);
}

public record PagedResult<T>(IReadOnlyList<T> Items, int TotalCount, int Page, int PageSize)
{
    public int TotalPages => PageSize == 0 ? 0 : (int)Math.Ceiling(TotalCount / (double)PageSize);
}
