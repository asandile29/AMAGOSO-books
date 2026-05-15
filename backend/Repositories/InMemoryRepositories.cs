using AmagosoDL.Api.Data;
using AmagosoDL.Api.Models;

namespace AmagosoDL.Api.Repositories;

// In-memory implementations — structured for easy MongoDB swap
// To add MongoDB: inject IMongoDatabase, replace _items with IMongoCollection<T>

public class InMemoryBookRepository : IBookRepository
{
    private readonly List<Book> _books = SeedData.Books;

    public Task<List<Book>> GetAllAsync() => Task.FromResult(_books.ToList());

    public Task<Book?> GetByIdAsync(string id) =>
        Task.FromResult(_books.FirstOrDefault(b => b.Id == id));

    public Task<List<Book>> SearchAsync(string query)
    {
        var q = query.ToLower();
        return Task.FromResult(_books.Where(b =>
            b.Title.ToLower().Contains(q) ||
            b.Author.ToLower().Contains(q) ||
            b.Tags.Any(t => t.ToLower().Contains(q))
        ).ToList());
    }

    public Task<List<Book>> GetFeaturedAsync() =>
        Task.FromResult(_books.Where(b => b.Featured).ToList());

    public Task<List<Book>> GetByLanguageAsync(string language) =>
        Task.FromResult(_books.Where(b => b.Language.Equals(language, StringComparison.OrdinalIgnoreCase)).ToList());

    public Task<List<Book>> GetByGenreAsync(string genre) =>
        Task.FromResult(_books.Where(b => b.Genre.Equals(genre, StringComparison.OrdinalIgnoreCase)).ToList());

    public Task<Book> CreateAsync(Book book)
    {
        book.Id = Guid.NewGuid().ToString("N")[..8];
        _books.Add(book);
        return Task.FromResult(book);
    }

    public Task<bool> UpdateAsync(string id, Book updated)
    {
        var idx = _books.FindIndex(b => b.Id == id);
        if (idx < 0) return Task.FromResult(false);
        _books[idx] = updated;
        return Task.FromResult(true);
    }

    public Task<bool> DeleteAsync(string id)
    {
        var book = _books.FirstOrDefault(b => b.Id == id);
        if (book is null) return Task.FromResult(false);
        _books.Remove(book);
        return Task.FromResult(true);
    }
}

public class InMemoryUserRepository : IUserRepository
{
    private readonly List<User> _users = SeedData.Users;

    public Task<List<User>> GetAllAsync() => Task.FromResult(_users.ToList());
    public Task<User?> GetByIdAsync(string id) => Task.FromResult(_users.FirstOrDefault(u => u.Id == id));
    public Task<User?> GetByEmailAsync(string email) => Task.FromResult(_users.FirstOrDefault(u => u.Email.Equals(email, StringComparison.OrdinalIgnoreCase)));

    public Task<User> CreateAsync(User user)
    {
        user.Id = $"u{_users.Count + 1:D3}";
        user.JoinedAt = DateTime.UtcNow;
        _users.Add(user);
        return Task.FromResult(user);
    }

    public Task<bool> UpdateAsync(string id, User updated)
    {
        var idx = _users.FindIndex(u => u.Id == id);
        if (idx < 0) return Task.FromResult(false);
        _users[idx] = updated;
        return Task.FromResult(true);
    }
}

public class InMemoryLibraryRepository : ILibraryRepository
{
    private readonly List<Library> _libs = SeedData.Libraries;

    public Task<List<Library>> GetAllAsync() => Task.FromResult(_libs.ToList());
    public Task<Library?> GetByIdAsync(string id) => Task.FromResult(_libs.FirstOrDefault(l => l.Id == id));

    public Task<Library> CreateAsync(Library library)
    {
        library.Id = $"l{_libs.Count + 1:D3}";
        _libs.Add(library);
        return Task.FromResult(library);
    }
}

public class InMemoryAuthorRepository : IAuthorRepository
{
    private readonly List<Author> _authors = SeedData.Authors;

    public Task<List<Author>> GetAllAsync() => Task.FromResult(_authors.ToList());
    public Task<Author?> GetByIdAsync(string id) => Task.FromResult(_authors.FirstOrDefault(a => a.Id == id));

    public Task<Author> CreateAsync(Author author)
    {
        author.Id = $"a{_authors.Count + 1:D3}";
        _authors.Add(author);
        return Task.FromResult(author);
    }
}
