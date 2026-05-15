using AmagosoDL.Api.Models;

namespace AmagosoDL.Api.Repositories;

// Interfaces — implement with InMemory now, swap to MongoDB later
public interface IBookRepository
{
    Task<List<Book>> GetAllAsync();
    Task<Book?> GetByIdAsync(string id);
    Task<List<Book>> SearchAsync(string query);
    Task<List<Book>> GetFeaturedAsync();
    Task<List<Book>> GetByLanguageAsync(string language);
    Task<List<Book>> GetByGenreAsync(string genre);
    Task<Book> CreateAsync(Book book);
    Task<bool> UpdateAsync(string id, Book book);
    Task<bool> DeleteAsync(string id);
}

public interface IUserRepository
{
    Task<List<User>> GetAllAsync();
    Task<User?> GetByIdAsync(string id);
    Task<User?> GetByEmailAsync(string email);
    Task<User> CreateAsync(User user);
    Task<bool> UpdateAsync(string id, User user);
}

public interface ILibraryRepository
{
    Task<List<Library>> GetAllAsync();
    Task<Library?> GetByIdAsync(string id);
    Task<Library> CreateAsync(Library library);
}

public interface IAuthorRepository
{
    Task<List<Author>> GetAllAsync();
    Task<Author?> GetByIdAsync(string id);
    Task<Author> CreateAsync(Author author);
}
