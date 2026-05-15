using AmagosoDL.Api.Models;

namespace AmagosoDL.Api.Data;

public static class SeedData
{
    public static List<Book> Books => new()
    {
        new() { Id = "b001", Title = "Izinganekwane: Tales from the Zulu Heartland", Author = "Nomvula Dlamini", AuthorId = "a001", Language = "isiZulu", Genre = "Folk Tales", Description = "A richly illustrated collection of traditional Zulu folktales passed down through generations of storytellers from the hills of KwaZulu-Natal.", CoverColor = "#8B4513", PublicationYear = 2022, Pages = 312, Rating = 4.8, RatingCount = 234, Featured = true, Isbn = "978-0-620-99001-1", Publisher = "Ubuntu Press", Tags = new() { "folklore", "tradition", "KwaZulu-Natal" } },
        new() { Id = "b002", Title = "Umthombo Wezibongo: Praise Poetry of the Xhosa Nation", Author = "Sipho Mthembu", AuthorId = "a002", Language = "isiXhosa", Genre = "Poetry", Description = "An authoritative anthology of izibongo — the ancient praise poetry tradition of the Xhosa people.", CoverColor = "#2C5F2E", PublicationYear = 2021, Pages = 248, Rating = 4.9, RatingCount = 187, Featured = true, Isbn = "978-0-620-99002-8", Publisher = "Nal'ibali Press", Tags = new() { "poetry", "Xhosa", "izibongo" } },
        new() { Id = "b003", Title = "Die Stilte van die Karoo", Author = "Elna van der Berg", AuthorId = "a003", Language = "Afrikaans", Genre = "Fiction", Description = "A lyrical novel set in the vast semi-desert of the Karoo, following three generations of a Coloured family.", CoverColor = "#C4622D", PublicationYear = 2023, Pages = 389, Rating = 4.7, RatingCount = 312, Featured = true, Isbn = "978-0-620-99003-5", Publisher = "Tafelberg Publishers", Tags = new() { "Karoo", "identity", "family" } },
        new() { Id = "b004", Title = "Moriti wa Motse: Shadow of the Village", Author = "Dineo Khumalo", AuthorId = "a004", Language = "Sesotho", Genre = "History", Description = "A groundbreaking historical account of the Sotho kingdoms from pre-colonial times through the reign of Moshoeshoe I.", CoverColor = "#4A235A", PublicationYear = 2020, Pages = 456, Rating = 4.6, RatingCount = 145, Featured = false, Isbn = "978-0-620-99004-2", Publisher = "Lesedi Academic Press", Tags = new() { "history", "Sotho", "Moshoeshoe" } },
        new() { Id = "b005", Title = "Vhu Ḽa Vhathu: The Humanity of People", Author = "Murendeni Tshivhase", AuthorId = "a006", Language = "Tshivenda", Genre = "Philosophy", Description = "A philosophical exploration of Ubuntu through the lens of Venda thought.", CoverColor = "#117A65", PublicationYear = 2021, Pages = 334, Rating = 4.9, RatingCount = 89, Featured = true, Isbn = "978-0-620-99006-6", Publisher = "Dzivha Academic Press", Tags = new() { "Ubuntu", "Venda", "philosophy" } },
        new() { Id = "b006", Title = "Umuntu Ngumuntu: I Am Because We Are", Author = "Dr. Thabo Nkosi", AuthorId = "a013", Language = "English", Genre = "Philosophy", Description = "A rigorous philosophical treatise on Ubuntu as a foundation for African political thought.", CoverColor = "#1A5276", PublicationYear = 2020, Pages = 523, Rating = 4.8, RatingCount = 389, Featured = true, Isbn = "978-0-620-99013-4", Publisher = "Wits University Press", Tags = new() { "Ubuntu", "philosophy", "politics" } },
        new() { Id = "b007", Title = "Isizwe Sikhona: The Nation Endures", Author = "Prof. Nokwanda Cele", AuthorId = "a019", Language = "isiZulu", Genre = "History", Description = "A sweeping narrative history of the Zulu nation from Shaka's unification through the Anglo-Zulu War.", CoverColor = "#6E2C00", PublicationYear = 2023, Pages = 589, Rating = 4.9, RatingCount = 567, Featured = true, Isbn = "978-0-620-99019-6", Publisher = "Ubuntu Press", Tags = new() { "Zulu", "history", "Shaka" } },
        new() { Id = "b008", Title = "Impepho: Sacred Smoke", Author = "Zanele Mokoena", AuthorId = "a009", Language = "isiZulu", Genre = "Heritage", Description = "An intimate exploration of izinyanga and izangoma healing traditions in contemporary South Africa.", CoverColor = "#6C3483", PublicationYear = 2022, Pages = 367, Rating = 4.8, RatingCount = 203, Featured = true, Isbn = "978-0-620-99009-7", Publisher = "Ubuntu Press", Tags = new() { "healing", "sangoma", "spirituality" } },
        new() { Id = "b009", Title = "Maatla a Basadi: Power of Women", Author = "Boipelo Ramotswe", AuthorId = "a010", Language = "Setswana", Genre = "Biography", Description = "Profiles of twenty remarkable Tswana women across five centuries.", CoverColor = "#922B21", PublicationYear = 2021, Pages = 412, Rating = 4.9, RatingCount = 278, Featured = true, Isbn = "978-0-620-99010-3", Publisher = "Botho Press", Tags = new() { "women", "biography", "feminism" } },
        new() { Id = "b010", Title = "The Ndebele Murals: Art as Language", Author = "Thandi Mahlangu", AuthorId = "a011", Language = "isiNdebele", Genre = "Heritage", Description = "A stunning scholarly and visual exploration of Ndebele mural art.", CoverColor = "#F39C12", PublicationYear = 2023, Pages = 289, Rating = 4.8, RatingCount = 167, Featured = false, Isbn = "978-0-620-99011-0", Publisher = "Iziko Cultural Press", Tags = new() { "art", "murals", "Ndebele" } },
    };

    public static List<Author> Authors => new()
    {
        new() { Id = "a001", Name = "Nomvula Dlamini", Bio = "Folklorist and oral historian from Nongoma, KwaZulu-Natal.", Location = "Nongoma, KZN", Languages = new() { "isiZulu" }, BookCount = 4 },
        new() { Id = "a002", Name = "Sipho Mthembu", Bio = "Poet and academic at the University of Fort Hare.", Location = "Alice, Eastern Cape", Languages = new() { "isiXhosa", "English" }, BookCount = 6 },
        new() { Id = "a003", Name = "Elna van der Berg", Bio = "Award-winning novelist from Oudtshoorn.", Location = "Oudtshoorn, Western Cape", Languages = new() { "Afrikaans", "English" }, BookCount = 3 },
        new() { Id = "a013", Name = "Dr. Thabo Nkosi", Bio = "Professor of Philosophy at the University of Pretoria.", Location = "Pretoria, Gauteng", Languages = new() { "English", "isiZulu" }, BookCount = 5 },
        new() { Id = "a019", Name = "Prof. Nokwanda Cele", Bio = "Distinguished Professor of History at UKZN.", Location = "Durban, KZN", Languages = new() { "isiZulu", "English" }, BookCount = 8 },
    };

    public static List<Library> Libraries => new()
    {
        new() { Id = "l001", Name = "Durban Central Library", Location = "Durban", Province = "KwaZulu-Natal", Type = "Public", MemberCount = 45000, PartnerSince = "2024", Contact = "library@durban.gov.za", Description = "The largest public library in eThekwini Municipality." },
        new() { Id = "l002", Name = "University of KwaZulu-Natal Library", Location = "Durban", Province = "KwaZulu-Natal", Type = "University", MemberCount = 32000, PartnerSince = "2024", Contact = "library@ukzn.ac.za", Description = "Academic library network serving UKZN's five campuses." },
        new() { Id = "l003", Name = "Johannesburg Public Library", Location = "Johannesburg", Province = "Gauteng", Type = "Public", MemberCount = 78000, PartnerSince = "2024", Contact = "library@joburg.org.za", Description = "Historic library at the heart of South Africa's largest city." },
        new() { Id = "l004", Name = "Cape Town City Library", Location = "Cape Town", Province = "Western Cape", Type = "Public", MemberCount = 56000, PartnerSince = "2025", Contact = "library@capetown.gov.za", Description = "Cape Town's premier public library with multilingual collections." },
        new() { Id = "l005", Name = "Vryheid Public Library", Location = "Vryheid", Province = "KwaZulu-Natal", Type = "Municipal", MemberCount = 8500, PartnerSince = "2024", Contact = "library@vryheid.gov.za", Description = "Community library serving the Vryheid district." },
    };

    public static List<User> Users => new()
    {
        new() { Id = "u001", Name = "Andiso Magoso", Email = "andisomagoso@gmail.com", Role = "admin", Institution = "AMAGOSO HOLDINGS", JoinedAt = new DateTime(2024, 1, 1), SavedBooks = new() { "b001", "b006", "b007" }, ReadingHistory = new() { "b001", "b002", "b006" } },
        new() { Id = "u002", Name = "Nomsa Khoza", Email = "nomsa.khoza@durban.gov.za", Role = "librarian", Institution = "Durban Central Library", JoinedAt = new DateTime(2024, 3, 15), SavedBooks = new() { "b001", "b008" }, ReadingHistory = new() { "b001", "b008", "b007" } },
        new() { Id = "u003", Name = "Siphamandla Ndlovu", Email = "sipho.ndlovu@student.ukzn.ac.za", Role = "reader", Institution = "UKZN", JoinedAt = new DateTime(2024, 6, 1), SavedBooks = new() { "b006", "b005" }, ReadingHistory = new() { "b006", "b005", "b002" } },
    };
}
